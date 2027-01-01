import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from 'maplibre-gl'
import { sampleField, type FieldAtHour, type WeatherGrid } from '@/frontend/domain/grid'
import { CLOUD_BANDS, CLOUD_LEVELS, HIGHEST_TOP, type CloudLayerId, type ObservedSky } from '@/frontend/domain/satellite'
import { drawCloudNoise, noiseProgram } from './cloud-noise'
import { COMPOSE_SHADER, DARK_BRIGHTNESS, FLAT_OPACITY, FORECAST_SHADER, OBSERVED_SHADER, PATTERN_SIZES } from './cloud-shaders'
import type { BBox } from '@/shared/grid'
import type { Theme } from '@/shared/theme'
import { TERRAIN_SOURCE } from './map-style'
import { fadeAt, latitudeAt, mercatorX, mercatorY } from '@/frontend/domain/projection'
import { RenderTarget, ShaderProgram, allReady, createTexture } from './shader-program'

interface CloudShape {
  /** Height of the base and thickness, in metres. */
  base: number
  depth: number
  /**
   * The same, in pixels: seen from far, real clouds are thinner than a pixel.
   * Below this size they are raised, so that they still float above the map.
   */
  minBase: number
  minDepth: number
  /** How much light is stopped by the whole thickness. */
  opticalDepth: number
  /** Share of the cloud taken by its fading edge. */
  softness: number
  /** Size of the pattern along and across the flow: cirrus are long threads, the others are round. */
  grain: [along: number, across: number]
  /** Thickness drawn under the top of the clouds seen by the satellite, in metres. */
  observedDepth: number
}

const SHAPES: Record<CloudLayerId, CloudShape> = {
  'clouds-low': {
    base: 1400,
    depth: 1300,
    minBase: 14,
    minDepth: 34,
    opticalDepth: 6,
    softness: 0.34,
    grain: [1, 1],
    observedDepth: 1200,
  },
  'clouds-mid': {
    base: 4800,
    depth: 900,
    minBase: 40,
    minDepth: 13,
    opticalDepth: 4.5,
    softness: 0.3,
    grain: [0.6, 0.6],
    observedDepth: 1400,
  },
  'clouds-high': {
    base: 9000,
    depth: 600,
    minBase: 66,
    minDepth: 8,
    opticalDepth: 2.2,
    softness: 0.6,
    grain: [2.2, 0.55],
    observedDepth: 1100,
  },
}

/** Direction of the threads of the cirrus, west to east with a slight slant. */
const FLOW_ANGLE = 0.35
/**
 * Zoom at which each size of the pattern is as wide as a tile of the map, and its share in the shapes. They are tied
 * to the ground: zooming in brings a cloud closer and adds details to it, but never replaces it by another one.
 */
const PATTERN = [
  { zoom: 3, share: 0.5 },
  { zoom: 5, share: 0.9 },
  { zoom: 7, share: 1 },
  { zoom: 9, share: 1 },
  { zoom: 11, share: 1 },
] as const satisfies { length: typeof PATTERN_SIZES }
/** Tilt in degrees from which clouds have their full opacity. */
const FULL_TILT = 40
/** Pixels for one metre of height, at least: the same lift as the clouds of the forecast. */
const MIN_RISE = 0.0075
/** Pixels computed for one layer. Clouds are soft: the screen does not need every one of its own. */
const MAX_PIXELS = 420_000
const GROUND_SIZE = 1024
const EARTH_CIRCUMFERENCE = 2 * Math.PI * 6_371_008.8
const RADIANS = Math.PI / 180

type Vector3 = [number, number, number]

/** Light on the clouds at one hour. Directions as in the shader: east, south, up. */
interface CloudLight {
  direction: Vector3
  sunlight: Vector3
  skylight: Vector3
}

function mix(a: Vector3, b: Vector3, t: number): Vector3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

const ramp = (from: number, to: number, value: number) => Math.max(0, Math.min(1, (value - from) / (to - from)))

/** White at noon, golden when the sun is low, blue-grey at night but still bright enough to be read. */
function lightAt(azimuthDeg: number, altitudeDeg: number): CloudLight {
  const height = Math.max(38, altitudeDeg) * RADIANS
  const azimuth = azimuthDeg * RADIANS
  const day = ramp(-6, 6, altitudeDeg)
  const noon = ramp(3, 28, altitudeDeg)
  return {
    direction: [Math.sin(azimuth) * Math.cos(height), -Math.cos(azimuth) * Math.cos(height), Math.sin(height)],
    sunlight: mix([0.2, 0.21, 0.23], mix([0.78, 0.66, 0.52], [0.72, 0.7, 0.67], noon), day),
    skylight: mix([0.4, 0.42, 0.47], mix([0.4, 0.44, 0.52], [0.42, 0.46, 0.52], noon), day),
  }
}

/** Matrix that turns a place on the screen into a place on the map, in the unit of the shader. */
function screenToMap(matrix: ArrayLike<number>, centre: [number, number], worldSize: number): Float64Array {
  const m = Float64Array.from(matrix)
  for (let row = 0; row < 4; row++) m[12 + row] += m[row] * centre[0] + m[4 + row] * centre[1]
  for (let i = 0; i < 12; i++) m[i] /= worldSize
  return invert(m)
}

/** Inverse of a 4 x 4 matrix, by elimination. */
function invert(source: Float64Array): Float64Array {
  const a = source.slice()
  const out = Float64Array.from({ length: 16 }, (_, i) => (i % 5 === 0 ? 1 : 0))
  for (let col = 0; col < 4; col++) {
    let pivot = col
    for (let row = col + 1; row < 4; row++) {
      if (Math.abs(a[row * 4 + col]) > Math.abs(a[pivot * 4 + col])) pivot = row
    }
    for (const m of [a, out]) {
      for (let k = 0; k < 4; k++) [m[col * 4 + k], m[pivot * 4 + k]] = [m[pivot * 4 + k], m[col * 4 + k]]
    }
    const scale = a[col * 4 + col]
    for (const m of [a, out]) for (let k = 0; k < 4; k++) m[col * 4 + k] /= scale
    for (let row = 0; row < 4; row++) {
      const factor = a[row * 4 + col]
      if (row === col || factor === 0) continue
      for (const m of [a, out]) for (let k = 0; k < 4; k++) m[row * 4 + k] -= factor * m[col * 4 + k]
    }
  }
  return out
}

interface CloudTools {
  forecast: ShaderProgram
  observed: ShaderProgram
  compose: ShaderProgram
  noise: WebGLTexture
  sky: WebGLTexture
  tops: WebGLTexture
}

/** What the three layers of clouds share: the shaders, the light, the images of the satellite, the height of the ground. */
export class CloudScene {
  light = lightAt(180, 45)
  /** Changes with everything that is not the camera: a new value redraws the clouds. */
  version = 0

  /** Clouds seen by the satellite. When there are some, they replace those of the forecast. */
  observed: ObservedSky | null = null

  private theme: Theme = 'light'
  private tools: {
    gl: WebGL2RenderingContext
    forecast: ShaderProgram
    observed: ShaderProgram
    compose: ShaderProgram
    pattern: ShaderProgram
    sky: WebGLTexture
    tops: WebGLTexture
  } | null = null
  private noise: WebGLTexture | null = null
  /** Image held by the graphics card. */
  private uploaded: ObservedSky | null = null
  private ground: { texture: WebGLTexture; supported: boolean; key: string } | null = null

  constructor(readonly map: MapLibreMap) {
    // The relief gets sharper as its tiles arrive.
    map.on('sourcedata', (event) => {
      if (event.sourceId === TERRAIN_SOURCE && map.getTerrain()) this.version++
    })
  }

  /** From 0 on a flat map to 1. */
  get tilt() {
    return Math.min(1, this.map.getPitch() / FULL_TILT)
  }

  /** From 0 to 1. */
  get brightness() {
    const { flat, tilted } = DARK_BRIGHTNESS
    return this.theme === 'dark' ? flat + (tilted - flat) * this.tilt : 1
  }

  setTheme(theme: Theme) {
    this.theme = theme
    this.map.triggerRepaint()
  }

  setSun(azimuthDeg: number, altitudeDeg: number) {
    this.light = lightAt(azimuthDeg, altitudeDeg)
    this.version++
    this.map.triggerRepaint()
  }

  setObserved(sky: ObservedSky | null) {
    if (this.observed === sky) return
    this.observed = sky
    this.version++
    this.map.triggerRepaint()
  }

  /** Gives the images of the satellite to the shader. The three levels share them. */
  useSky(gl: WebGL2RenderingContext, tools: CloudTools, sky: ObservedSky) {
    const { observed, sky: pixels, tops: heights } = tools
    observed.texture('u_sky', 0, gl.TEXTURE_2D, pixels)
    observed.texture('u_tops', 1, gl.TEXTURE_2D, heights)
    if (this.uploaded === sky) return
    this.uploaded = sky
    prepareUpload(gl)
    const tops = new Uint8Array(sky.tops.values.length * 2)
    sky.tops.values.forEach((value, i) => tops.set([value, value > 0 ? 255 : 0], i * 2))
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, sky.tops.width, sky.tops.height, 0, gl.RG, gl.UNSIGNED_BYTE, tops)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sky.width, sky.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, sky.pixels)
  }

  /** Null while the graphics card prepares the shaders. The first call starts it. */
  toolsFor(gl: WebGL2RenderingContext): CloudTools | null {
    if (this.tools?.gl !== gl) {
      this.noise = null
      this.tools = {
        gl,
        forecast: new ShaderProgram(gl, FORECAST_SHADER),
        observed: new ShaderProgram(gl, OBSERVED_SHADER),
        compose: new ShaderProgram(gl, COMPOSE_SHADER),
        pattern: noiseProgram(gl),
        sky: createTexture(gl, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE),
        tops: createTexture(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE),
      }
      const supported = Boolean(
        gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'),
      )
      const texture = createTexture(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_NEAREST, gl.CLAMP_TO_EDGE)
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.log2(GROUND_SIZE), gl.RGBA16F, GROUND_SIZE, GROUND_SIZE)
      this.ground = { texture, supported, key: '' }
    }
    const { tools } = this
    if (!allReady([tools.forecast, tools.observed, tools.compose, tools.pattern], this.map)) return null
    this.noise ??= drawCloudNoise(gl, tools.pattern)
    return { ...tools, noise: this.noise }
  }

  /** Height of the relief over an area, or null on a flat map. The layers of one frame share the drawing. */
  groundOver(area: MapArea, draw: CustomRenderMethodInput['renderTerrainHeightMap'], key: string) {
    const { ground } = this
    if (!draw || !ground?.supported) return null
    if (ground.key !== key) {
      ground.key = key
      draw({ texture: ground.texture, width: GROUND_SIZE, height: GROUND_SIZE, bounds: area })
      // The smallest level holds the mean height.
      this.tools?.gl.bindTexture(this.tools.gl.TEXTURE_2D, ground.texture)
      this.tools?.gl.generateMipmap(this.tools.gl.TEXTURE_2D)
    }
    return ground.texture
  }
}

/** Images start at the top left, one row right after the other. MapLibre leaves other settings behind. */
function prepareUpload(gl: WebGL2RenderingContext) {
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
}

type MapArea = [west: number, north: number, east: number, south: number]

/** Edges of an area on the square of the map. */
const mapArea = ({ west, north, east, south }: BBox): MapArea => [
  mercatorX(west),
  mercatorY(north),
  mercatorX(east),
  mercatorY(south),
]

const COVER_PIXELS_PER_CELL = 8
/** A closer zoom brings a finer forecast of the same hour: its clouds grow or shrink instead of jumping. */
const REFINE_MS = 900

/** Cover of one level at one hour, in percent, enlarged so that the cells of the grid do not show. */
interface Cover {
  grid: WeatherGrid
  time: string
  width: number
  height: number
  values: Float32Array
}

function readCover({ grid, field, timeIndex }: FieldAtHour & { field: Float32Array }): Cover {
  const width = grid.cols * COVER_PIXELS_PER_CELL
  const height = grid.rows * COVER_PIXELS_PER_CELL
  const values = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    const lat = latitudeAt(grid, (y + 0.5) / height)
    for (let x = 0; x < width; x++) {
      const lng = grid.west + ((grid.east - grid.west) * (x + 0.5)) / width
      // A missing value is a clear sky.
      values[y * width + x] = sampleField(grid, field, timeIndex, lng, lat) || 0
    }
  }
  return { grid, time: grid.times[timeIndex], width, height, values }
}

/** The former cover, over the area of the new one. Where it knew nothing, the new one is already right. */
function moveCover(former: Cover, next: Cover): Float32Array {
  const [west, north, east, south] = mapArea(former.grid)
  const area = mapArea(next.grid)
  return next.values.map((value, i) => {
    const u = area[0] + ((area[2] - area[0]) * ((i % next.width) + 0.5)) / next.width
    const v = area[1] + ((area[3] - area[1]) * (Math.floor(i / next.width) + 0.5)) / next.height
    const x = Math.floor(((u - west) / (east - west)) * former.width)
    const y = Math.floor(((v - north) / (south - north)) * former.height)
    const known = x >= 0 && y >= 0 && x < former.width && y < former.height
    return known ? former.values[y * former.width + x] : value
  })
}

/** One level of clouds, as a volume that floats above the map. */
export class CloudLayer implements CustomLayerInterface {
  readonly type = 'custom'
  opacity = 1

  private readonly shape: CloudShape
  private cover: Cover | null = null
  /** Cover from which the present one grows, and when it started to. */
  private former: { values: Float32Array; since: number } | null = null
  private coverTexture: WebGLTexture | null = null
  private target: RenderTarget | null = null
  /** Camera and data of the last drawing: nothing is computed again while they stay the same. */
  private drawn = ''

  constructor(
    readonly id: string,
    private readonly level: CloudLayerId,
    private readonly scene: CloudScene,
  ) {
    this.shape = SHAPES[level]
  }

  /** Cover of the whole grid at one hour, from 0 to 100 %. */
  setField(cover: FieldAtHour | null) {
    const { field } = cover ?? {}
    const next = cover && field ? readCover({ ...cover, field }) : null
    const refined = this.cover && next && this.cover.grid !== next.grid && this.cover.time === next.time
    this.former = refined ? { values: moveCover(this.cover!, next), since: performance.now() } : null
    this.cover = next
    this.drawn = ''
    this.scene.map.triggerRepaint()
  }

  /** The cover as an image, on its way from the former one if there is one. */
  private drawCover({ values, width, height }: Cover): Uint8Array {
    const { former } = this
    const progress = former ? ramp(0, REFINE_MS, performance.now() - former.since) : 1
    if (progress === 1) this.former = null
    const weight = progress * progress * (3 - 2 * progress)
    return Uint8Array.from(values, (value, i) => {
      const percent = former ? former.values[i] + (value - former.values[i]) * weight : value
      return percent * 2.55 * fadeAt(((i % width) + 0.5) / width) * fadeAt((Math.floor(i / width) + 0.5) / height)
    })
  }

  /** The shaders are prepared while the forecast is on its way. */
  onAdd(_map: MapLibreMap, gl: WebGL2RenderingContext) {
    this.scene.toolsFor(gl)
  }

  prerender(gl: WebGL2RenderingContext, input: CustomRenderMethodInput) {
    const { cover, scene } = this
    const { observed } = scene
    const area = observed ?? cover?.grid
    const tools = area && scene.toolsFor(gl)
    if (!tools) return
    // Nothing grows in the images of the satellite.
    if (observed) this.former = null
    if (this.former) {
      this.drawn = ''
      scene.map.triggerRepaint()
    }
    const matrix = input.defaultProjectionData.mainMatrix
    const { width, height } = this.targetSize(gl)
    const relief = input.renderTerrainHeightMap ? (scene.map.getTerrain()?.exaggeration ?? 1) : 0
    const camera = [scene.version, relief, ...matrix].join()
    const key = `${camera},${width},${height}`
    if (this.drawn === key) return
    this.drawn = key

    const program = observed ? tools.observed : tools.forecast
    const edges = mapArea(area)
    const ground = scene.groundOver(edges, input.renderTerrainHeightMap, `${camera},${edges}`)
    this.target ??= new RenderTarget(gl)
    // Before the textures of the shader: a new size changes the texture in use.
    this.target.begin(width, height)
    program.use()
    if (observed) this.useObserved(gl, tools, observed)
    else if (cover) this.useForecast(gl, program, cover, tools.noise)
    if (ground) program.texture('u_ground', 2, gl.TEXTURE_2D, ground)
    else gl.uniform1i(program.at('u_ground'), 2)
    const view = this.placeCamera(gl, program, matrix, edges, relief)
    if (observed) gl.uniform1f(program.at('u_rise'), Math.hypot(view.metre, MIN_RISE) * scene.tilt)
    else {
      const { base, depth, minBase, minDepth } = this.shape
      gl.uniform1f(program.at('u_lift'), Math.hypot(base * view.metre, minBase))
      gl.uniform1f(program.at('u_thickness'), Math.hypot(depth * view.metre, minDepth))
      gl.uniform1f(program.at('u_pixel_angle'), (2 * Math.tan(input.fov / 2)) / height)
      this.placePattern(gl, program, view.centre, view.worldSize, scene.map.getZoom())
    }

    gl.disable(gl.BLEND)
    program.draw()
    this.target.end()
  }

  private useObserved(gl: WebGL2RenderingContext, tools: CloudTools, sky: ObservedSky) {
    const program = tools.observed
    this.scene.useSky(gl, tools, sky)
    const [from, to] = CLOUD_BANDS[this.level]
    const rank = CLOUD_LEVELS.indexOf(this.level)
    gl.uniform3f(program.at('u_level'), Number(rank === 0), Number(rank === 1), Number(rank === 2))
    gl.uniform3f(program.at('u_band'), from, to, HIGHEST_TOP)
    gl.uniform1f(program.at('u_thickness'), this.shape.observedDepth)
  }

  private useForecast(gl: WebGL2RenderingContext, program: ShaderProgram, cover: Cover, noise: WebGLTexture) {
    if (!this.coverTexture) this.coverTexture = createTexture(gl, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE)
    program.texture('u_cover', 0, gl.TEXTURE_2D, this.coverTexture)
    prepareUpload(gl)
    const pixels = this.drawCover(cover)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cover.width, cover.height, 0, gl.RED, gl.UNSIGNED_BYTE, pixels)
    program.texture('u_noise', 1, gl.TEXTURE_3D, noise)
    gl.uniform1f(program.at('u_optical_depth'), this.shape.opticalDepth)
  }

  render(gl: WebGL2RenderingContext) {
    const compose = this.scene.toolsFor(gl)?.compose
    if (!compose || !this.target || !(this.scene.observed ?? this.cover)) return
    compose.use()
    compose.texture('u_clouds', 0, gl.TEXTURE_2D, this.target.texture)
    gl.uniform2f(compose.at('u_texel'), 1 / this.target.width, 1 / this.target.height)
    // Seen from above, the map stays readable through the clouds. The more it tilts, the more real they get.
    const flat = this.scene.observed ? FLAT_OPACITY.observed : FLAT_OPACITY.forecast
    gl.uniform1f(compose.at('u_opacity'), this.opacity * (flat + (1 - flat) * this.scene.tilt))
    gl.uniform1f(compose.at('u_brightness'), this.scene.brightness)
    compose.draw()
  }

  /** Everything the shaders need to know about the camera and the light. */
  private placeCamera(
    gl: WebGL2RenderingContext,
    program: ShaderProgram,
    matrix: ArrayLike<number>,
    [west, north, east, south]: MapArea,
    relief: number,
  ): { metre: number; centre: [number, number]; worldSize: number } {
    const { map, light } = this.scene
    const { lng, lat } = map.getCenter()
    const centre: [number, number] = [mercatorX(lng), mercatorY(lat)]
    const worldSize = 512 * 2 ** map.getZoom()
    const pixelsPerMetre = worldSize / (EARTH_CIRCUMFERENCE * Math.cos(lat * RADIANS))

    const inverse = screenToMap(matrix, centre, worldSize)
    gl.uniformMatrix4fv(program.at('u_inverse'), false, inverse)
    // The point from which every line of sight starts.
    gl.uniform3f(program.at('u_eye'), inverse[8] / inverse[11], inverse[9] / inverse[11], inverse[10] / inverse[11])
    gl.uniform4f(
      program.at('u_area'),
      (west - centre[0]) * worldSize,
      (north - centre[1]) * worldSize,
      (east - centre[0]) * worldSize,
      (south - centre[1]) * worldSize,
    )
    gl.uniform1f(program.at('u_ground_scale'), relief ? pixelsPerMetre : 0)
    gl.uniform1f(program.at('u_tilt'), this.scene.tilt)
    gl.uniform3f(program.at('u_sun'), ...light.direction)
    gl.uniform3f(program.at('u_sunlight'), ...light.sunlight)
    gl.uniform3f(program.at('u_skylight'), ...light.skylight)
    // Clouds are raised with the relief, to stay at the right height on the mountains.
    return { metre: pixelsPerMetre * (relief || 1), centre, worldSize }
  }

  /** Sizes too small for the zoom are left out. They come in little by little. */
  private placePattern(
    gl: WebGL2RenderingContext,
    program: ShaderProgram,
    centre: [number, number],
    worldSize: number,
    zoom: number,
  ) {
    const [along, across] = this.shape.grain
    const angle = this.level === 'clouds-high' ? FLOW_ANGLE : 0
    const sizes = PATTERN.map((size) => ({ ...size, share: size.share * ramp(size.zoom - 3, size.zoom - 1, zoom) }))
    const shown = sizes.filter(({ share }) => share > 0)
    const total = Math.hypot(...shown.map(({ share }) => share))
    const matrices: number[] = []
    const shifts: number[] = []
    for (const [rank, size] of shown.entries()) {
      const [cos, sin] = [Math.cos(angle) * 2 ** size.zoom, Math.sin(angle) * 2 ** size.zoom]
      const pattern = [cos / along, -sin / across, sin / along, cos / across]
      matrices.push(...pattern.map((value) => value / worldSize))
      // The pattern repeats every unit: only the remainder counts, and it keeps its precision.
      shifts.push(
        (pattern[0] * centre[0] + pattern[2] * centre[1]) % 1,
        (pattern[1] * centre[0] + pattern[3] * centre[1]) % 1,
        // Another slice for each level and each size: the same shapes must not come back.
        SHAPES[this.level].minBase / 97 + rank * 0.37,
      )
    }
    gl.uniformMatrix2fv(program.at('u_pattern'), false, matrices)
    gl.uniform3fv(program.at('u_shift'), shifts)
    gl.uniform1f(program.at('u_upright'), 1 / (512 * along))
    gl.uniform1fv(program.at('u_strength'), shown.map(({ share }) => share / total))
    // The wide sizes change slowly: without this, the more there are, the more blurred the edges.
    const local = Math.hypot(...shown.map((size) => size.share * ramp(zoom - 4, zoom - 1, size.zoom)))
    gl.uniform1f(program.at('u_softness'), (this.shape.softness * local) / total)
    gl.uniform1i(program.at('u_wide_sizes'), shown.filter((size) => size.zoom < zoom - 1).length)
    gl.uniform1i(program.at('u_sizes'), shown.length)
  }

  private targetSize(gl: WebGL2RenderingContext) {
    const { drawingBufferWidth, drawingBufferHeight } = gl
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (drawingBufferWidth * drawingBufferHeight)))
    return { width: Math.ceil(drawingBufferWidth * scale), height: Math.ceil(drawingBufferHeight * scale) }
  }
}

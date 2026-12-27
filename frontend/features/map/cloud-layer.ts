import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from 'maplibre-gl'
import { sampleField, type WeatherGrid } from '@/frontend/domain/grid'
import { NOISE_SIZE, NOISE_STATISTICS, createCloudNoise } from './cloud-noise'
import { TERRAIN_SOURCE } from './map-style'
import { fadeAt, latitudeAt, mercatorX, mercatorY } from './projection'
import { RenderTarget, ShaderProgram, createTexture } from './shader-program'

export type CloudLevel = 'low' | 'mid' | 'high'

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
}

const SHAPES: Record<CloudLevel, CloudShape> = {
  low: { base: 1400, depth: 1300, minBase: 14, minDepth: 34, opticalDepth: 6, softness: 0.34, grain: [1, 1] },
  mid: { base: 4800, depth: 900, minBase: 40, minDepth: 13, opticalDepth: 4.5, softness: 0.3, grain: [0.6, 0.6] },
  high: { base: 9000, depth: 600, minBase: 66, minDepth: 8, opticalDepth: 2.2, softness: 0.6, grain: [2.2, 0.55] },
}

/** Direction of the threads of the cirrus, west to east with a slight slant. */
const FLOW_ANGLE = 0.35
/** Beyond this zoom clouds grow with the map: they have reached their real size. */
const MAX_PATTERN_ZOOM = 11
/** Share of the opacity left on a flat map, and tilt in degrees from which clouds have it all. */
const FLAT_OPACITY = 0.58
const FULL_TILT = 40
/** Pixels computed for one layer. Clouds are soft: the screen does not need every one of its own. */
const MAX_PIXELS = 420_000
const GROUND_SIZE = 1024
const EARTH_CIRCUMFERENCE = 2 * Math.PI * 6_371_008.8
const RADIANS = Math.PI / 180

/**
 * Follows the line of sight of each pixel through a layer of cloud, and adds up the light the cloud sends back.
 * Lengths are in pixels of the map, from its centre: x to the east, y to the south, z up.
 */
const CLOUD_SHADER = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform mat4 u_inverse;
uniform vec3 u_eye;
uniform float u_pixel_angle;
uniform vec4 u_area;
uniform float u_lift;
uniform float u_thickness;
uniform float u_optical_depth;
uniform float u_softness;
uniform vec3 u_sun;
uniform vec3 u_sunlight;
uniform vec3 u_skylight;
/** 0 on a flat map, 1 when it is tilted. Shadows would be mistaken for the colours of the layers below. */
uniform float u_tilt;
uniform sampler2D u_cover;
uniform sampler2D u_ground;
uniform float u_ground_scale;
uniform sampler3D u_noise;
uniform mat2 u_pattern[2];
uniform vec3 u_shift[2];
uniform float u_pattern_blend;
in vec2 v_position;
out vec4 result;

const vec2 MEAN = vec2(${NOISE_STATISTICS.mean.join(', ')});
const vec2 DEVIATION = vec2(${NOISE_STATISTICS.deviation.join(', ')});

/** Height of the base of the clouds, and their thickness. */
float base;
float depth;
/** Width of one pixel at the distance reached along the line of sight. */
float footprint = 1.0;
/** Hollows (0) and bumps (1) of the last cloud sampled. */
float relief = 0.0;

vec2 inArea(vec3 p) {
  return (p.xy - u_area.xy) / (u_area.zw - u_area.xy);
}

float coverAt(vec3 p) {
  return texture(u_cover, inArea(p)).r;
}

/** Height of the terrain. Zero when the map is flat. */
float groundAt(vec3 p) {
  vec2 uv = inArea(p);
  if (u_ground_scale == 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return 0.0;
  return textureLod(u_ground, vec2(uv.x, 1.0 - uv.y), 0.0).r * u_ground_scale;
}

float patternAt(vec3 p, int size, float detail) {
  vec3 q = vec3(u_pattern[size] * p.xy, p.z * u_pattern[size][0][0] * 1.6) + u_shift[size];
  // Far away, a coarser copy of the pattern keeps it from flickering.
  float blur = log2(footprint * length(u_pattern[size][0]) * ${NOISE_SIZE.toFixed(1)});
  float billows = (textureLod(u_noise, q, max(blur, 1.0 - detail)).r - MEAN.x) / DEVIATION.x;
  if (detail == 0.0) return billows;
  float edges = (textureLod(u_noise, q * 4.0, blur + 2.0).g - MEAN.y) / DEVIATION.y;
  return billows * 0.94 + edges * 0.34;
}

/** Between 0 and 1, every value as frequent as the others: a threshold on it is a share of the sky. */
float shareAt(vec3 p, float detail) {
  float near = u_pattern_blend;
  float value = 0.0;
  if (near < 1.0) value += (1.0 - near) * patternAt(p, 0, detail);
  if (near > 0.0) value += near * patternAt(p, 1, detail);
  return 1.0 / (1.0 + exp(-1.7 * value / length(vec2(near, 1.0 - near))));
}

/** Flat under, bumpy on top: the higher in the layer, the fewer places the cloud reaches. */
float densityAt(vec3 p, float cover, float detail) {
  float height = (p.z - base) / depth;
  if (height < 0.0 || height > 1.0 || cover < 0.01) return 0.0;
  float reach = cover * (1.0 - 0.85 * height * height);
  // The middle of the soft edge is where the forecast puts the limit of the cloud. The last clouds are sharper:
  // a wide edge would draw the straight lines of the grid where the cover drops to zero.
  float edge = 0.5 * u_softness * min(1.0, 2.5 * cover);
  relief = shareAt(p, detail);
  return smoothstep(-edge, edge, relief - 1.0 + reach) * smoothstep(0.0, 0.12, height);
}

/** Distance to the ground along the line of sight. */
float groundDistance(vec3 direction, float limit) {
  float sea = direction.z < 0.0 ? -u_eye.z / direction.z : limit;
  if (u_ground_scale == 0.0) return min(limit, sea);
  float highest = 5000.0 * u_ground_scale;
  float from = direction.z < 0.0 ? max(0.0, (highest - u_eye.z) / direction.z) : 0.0;
  float to = min(limit, sea);
  const int STEPS = 48;
  float above = 1.0;
  float before = from;
  for (int i = 1; i <= STEPS; i++) {
    float t = mix(from, to, float(i) / float(STEPS));
    vec3 p = u_eye + direction * t;
    float gap = p.z - groundAt(p);
    if (gap <= 0.0) return mix(before, t, above / (above - gap));
    above = gap;
    before = t;
  }
  return to;
}

void main() {
  // Forecasts count from the ground: clouds rise with the mean height of the relief on the screen.
  vec4 mean = u_ground_scale > 0.0 ? textureLod(u_ground, vec2(0.5), 20.0) : vec4(0.0);
  float land = mean.a > 0.0 ? max(0.0, mean.r / mean.a) * u_ground_scale : 0.0;
  // They stay under the eye, even right above the ground.
  float room = min(1.0, 0.55 * max(0.0, u_eye.z - land) / (u_lift + u_thickness));
  base = land + u_lift * room;
  depth = u_thickness * room;

  vec4 end = u_inverse * vec4(v_position, 1.0, 1.0);
  vec3 toEnd = end.xyz / end.w - u_eye;
  float limit = length(toEnd);
  vec3 direction = toEnd / limit;
  float ground = groundDistance(direction, limit);

  // Part of the line inside the layer, over the area covered by the forecast.
  vec3 inverse = 1.0 / (direction + vec3(equal(direction, vec3(0.0))) * 1e-6);
  vec3 low = (vec3(u_area.xy, base) - u_eye) * inverse;
  vec3 high = (vec3(u_area.zw, base + depth) - u_eye) * inverse;
  vec3 entries = min(low, high);
  vec3 exits = max(low, high);
  float entry = max(max(entries.x, entries.y), max(entries.z, 0.0));
  float exit = min(min(exits.x, exits.y), min(exits.z, ground));

  vec3 light = vec3(0.0);
  float through = 1.0;
  float extinction = u_optical_depth / depth;
  if (exit > entry) {
    float steps = clamp(ceil((exit - entry) / depth * 12.0), 12.0, 40.0);
    float stride = (exit - entry) / steps;
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float toSun = depth * 0.32;
    for (float i = 0.0; i < steps && through > 0.02; i++) {
      float t = entry + (i + jitter) * stride;
      vec3 p = u_eye + direction * t;
      footprint = t * u_pixel_angle;
      // Nothing right in front of the eye: a cloud would hide the whole map.
      float density = densityAt(p, coverAt(p), 1.0) * smoothstep(40.0, 260.0, t);
      if (density <= 0.0) continue;

      float hollow = 1.0 - relief;
      float cover = coverAt(p);
      float shade = 0.0;
      for (float k = 0.5; k < 3.0; k++) shade += densityAt(p + u_sun * toSun * k, cover, 0.0) * toSun * extinction;
      // Light bounces inside a cloud: even its shaded parts receive some.
      float sun = 0.65 * exp(-0.7 * shade) + 0.35 * exp(-0.12 * shade);
      float height = (p.z - base) / depth;
      vec3 color = (u_sunlight * sun + u_skylight * (0.7 + 0.3 * height)) * (1.0 - 0.22 * hollow * hollow);
      color = mix(u_sunlight + u_skylight, color, 0.4 + 0.6 * u_tilt);
      float kept = exp(-density * extinction * stride);
      light += through * (1.0 - kept) * color;
      through *= kept;
    }
  }

  // Shadow on the ground: what the cloud puts between this place and the sun.
  float shadow = 0.0;
  if (ground < limit) {
    vec3 p = u_eye + direction * ground;
    footprint = ground * u_pixel_angle;
    float climb = base + 0.3 * depth - p.z;
    if (climb > 0.0) {
      vec3 under = p + u_sun * climb / u_sun.z;
      shadow = densityAt(under, coverAt(under), 0.0) * (1.0 - exp(-0.35 * u_optical_depth)) * (0.06 + 0.18 * u_tilt);
    }
  }
  float alpha = 1.0 - through;
  result = vec4(light + through * shadow * vec3(0.04, 0.07, 0.14), alpha + through * shadow);
}`

/** Puts the clouds on the map, slightly softened: this hides the grain left by the sampling. */
const COMPOSE_SHADER = `#version 300 es
precision mediump float;
uniform sampler2D u_clouds;
uniform vec2 u_texel;
uniform float u_opacity;
in vec2 v_position;
out vec4 result;
void main() {
  vec2 uv = v_position * 0.5 + 0.5;
  result = 0.25 * u_opacity * (
    texture(u_clouds, uv + u_texel * vec2(-0.75, -0.25)) + texture(u_clouds, uv + u_texel * vec2(0.25, -0.75)) +
    texture(u_clouds, uv + u_texel * vec2(0.75, 0.25)) + texture(u_clouds, uv + u_texel * vec2(-0.25, 0.75)));
}`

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

/** What the three layers of clouds share: the shaders, the noise, the light and the height of the ground. */
export class CloudScene {
  light = lightAt(180, 45)
  /** Changes with everything that is not the camera: a new value redraws the clouds. */
  version = 0

  private tools: { gl: WebGL2RenderingContext; clouds: ShaderProgram; compose: ShaderProgram; noise: WebGLTexture } | null = null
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

  setSun(azimuthDeg: number, altitudeDeg: number) {
    this.light = lightAt(azimuthDeg, altitudeDeg)
    this.version++
    this.map.triggerRepaint()
  }

  toolsFor(gl: WebGL2RenderingContext) {
    if (this.tools?.gl !== gl) {
      this.tools = {
        gl,
        clouds: new ShaderProgram(gl, CLOUD_SHADER),
        compose: new ShaderProgram(gl, COMPOSE_SHADER),
        noise: createCloudNoise(gl),
      }
      const supported = Boolean(
        gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'),
      )
      const texture = createTexture(gl, gl.TEXTURE_2D, gl.LINEAR_MIPMAP_NEAREST, gl.CLAMP_TO_EDGE)
      gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.log2(GROUND_SIZE), gl.RGBA16F, GROUND_SIZE, GROUND_SIZE)
      this.ground = { texture, supported, key: '' }
    }
    return this.tools
  }

  /** Height of the relief over an area, or null on a flat map. The layers of one frame share the drawing. */
  groundOver(area: [number, number, number, number], draw: CustomRenderMethodInput['renderTerrainHeightMap'], key: string) {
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

const COVER_PIXELS_PER_CELL = 8

/** One level of clouds, as a volume that floats above the map. */
export class CloudLayer implements CustomLayerInterface {
  readonly type = 'custom'
  opacity = 1

  private readonly shape: CloudShape
  private cover: { pixels: Uint8Array; width: number; height: number; area: [number, number, number, number] } | null = null
  private coverTexture: WebGLTexture | null = null
  private target: RenderTarget | null = null
  /** Camera and data of the last drawing: nothing is computed again while they stay the same. */
  private drawn = ''

  constructor(
    readonly id: string,
    private readonly level: CloudLevel,
    private readonly scene: CloudScene,
  ) {
    this.shape = SHAPES[level]
  }

  /** Cover of the whole grid at one hour, from 0 to 100 %. */
  setField(grid: WeatherGrid, field: Float32Array, timeIndex: number) {
    const width = grid.cols * COVER_PIXELS_PER_CELL
    const height = grid.rows * COVER_PIXELS_PER_CELL
    const pixels = new Uint8Array(width * height)
    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height
      const lat = latitudeAt(grid, v)
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width
        const percent = sampleField(grid, field, timeIndex, grid.west + (grid.east - grid.west) * u, lat)
        // A missing value gives NaN, stored as 0: no cloud.
        pixels[y * width + x] = percent * 2.55 * fadeAt(u) * fadeAt(v)
      }
    }
    const area = [mercatorX(grid.west), mercatorY(grid.north), mercatorX(grid.east), mercatorY(grid.south)] as const
    this.cover = { pixels, width, height, area: [...area] }
    this.drawn = ''
    this.scene.map.triggerRepaint()
  }

  prerender(gl: WebGL2RenderingContext, input: CustomRenderMethodInput) {
    const { cover, scene } = this
    if (!cover) return
    const matrix = input.defaultProjectionData.mainMatrix
    const { width, height } = this.targetSize(gl)
    const relief = input.renderTerrainHeightMap ? (scene.map.getTerrain()?.exaggeration ?? 1) : 0
    const camera = [scene.version, relief, ...matrix].join()
    const key = `${camera},${width},${height}`
    if (this.drawn === key) return
    this.drawn = key

    const { clouds, noise } = scene.toolsFor(gl)
    const ground = scene.groundOver(cover.area, input.renderTerrainHeightMap, `${camera},${cover.area}`)
    this.target ??= new RenderTarget(gl)
    // Before the textures of the shader: a new size changes the texture in use.
    this.target.begin(width, height)
    if (!this.coverTexture) this.coverTexture = createTexture(gl, gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE)

    clouds.use()
    clouds.texture('u_cover', 0, gl.TEXTURE_2D, this.coverTexture)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cover.width, cover.height, 0, gl.RED, gl.UNSIGNED_BYTE, cover.pixels)
    clouds.texture('u_noise', 1, gl.TEXTURE_3D, noise)
    if (ground) clouds.texture('u_ground', 2, gl.TEXTURE_2D, ground)
    else gl.uniform1i(clouds.at('u_ground'), 2)
    gl.uniform1f(clouds.at('u_pixel_angle'), (2 * Math.tan(input.fov / 2)) / height)
    this.placeCamera(gl, clouds, matrix, cover.area, relief)

    gl.disable(gl.BLEND)
    clouds.draw()
    this.target.end()
  }

  render(gl: WebGL2RenderingContext) {
    if (!this.cover || !this.target) return
    const { compose } = this.scene.toolsFor(gl)
    compose.use()
    compose.texture('u_clouds', 0, gl.TEXTURE_2D, this.target.texture)
    gl.uniform2f(compose.at('u_texel'), 1 / this.target.width, 1 / this.target.height)
    // Seen from above, the map stays readable through the clouds. The more it tilts, the more real they get.
    gl.uniform1f(compose.at('u_opacity'), this.opacity * (FLAT_OPACITY + (1 - FLAT_OPACITY) * this.scene.tilt))
    compose.draw()
  }

  /** Everything the shader needs to know about the camera, the size of the clouds and the light. */
  private placeCamera(
    gl: WebGL2RenderingContext,
    program: ShaderProgram,
    matrix: ArrayLike<number>,
    [west, north, east, south]: [number, number, number, number],
    relief: number,
  ) {
    const { map, light } = this.scene
    const { base, depth, minBase, minDepth, opticalDepth, softness } = this.shape
    const { lng, lat } = map.getCenter()
    const zoom = map.getZoom()
    const centre: [number, number] = [mercatorX(lng), mercatorY(lat)]
    const worldSize = 512 * 2 ** zoom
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

    // Clouds are raised with the relief, to stay at the right height on the mountains.
    const metre = pixelsPerMetre * (relief || 1)
    gl.uniform1f(program.at('u_lift'), Math.hypot(base * metre, minBase))
    gl.uniform1f(program.at('u_thickness'), Math.hypot(depth * metre, minDepth))
    gl.uniform1f(program.at('u_ground_scale'), relief ? pixelsPerMetre : 0)
    gl.uniform1f(program.at('u_optical_depth'), opticalDepth)
    gl.uniform1f(program.at('u_softness'), softness)
    gl.uniform1f(program.at('u_tilt'), this.scene.tilt)
    gl.uniform3f(program.at('u_sun'), ...light.direction)
    gl.uniform3f(program.at('u_sunlight'), ...light.sunlight)
    gl.uniform3f(program.at('u_skylight'), ...light.skylight)
    this.placePattern(gl, program, centre, worldSize, Math.min(zoom, MAX_PATTERN_ZOOM))
  }

  /** Clouds keep the same size on the screen: two sizes of the pattern are blended while zooming. */
  private placePattern(
    gl: WebGL2RenderingContext,
    program: ShaderProgram,
    centre: [number, number],
    worldSize: number,
    zoom: number,
  ) {
    const [along, across] = this.shape.grain
    const angle = this.level === 'high' ? FLOW_ANGLE : 0
    const level = Math.floor(zoom)
    const matrices: number[] = []
    const shifts: number[] = []
    for (const size of [level, level + 1]) {
      const [cos, sin] = [Math.cos(angle) * 2 ** size, Math.sin(angle) * 2 ** size]
      const pattern = [cos / along, -sin / across, sin / along, cos / across]
      matrices.push(...pattern.map((value) => value / worldSize))
      // The pattern repeats every unit: only the remainder counts, and it keeps its precision.
      shifts.push(
        (pattern[0] * centre[0] + pattern[2] * centre[1]) % 1,
        (pattern[1] * centre[0] + pattern[3] * centre[1]) % 1,
        SHAPES[this.level].minBase / 97,
      )
    }
    gl.uniformMatrix2fv(program.at('u_pattern'), false, matrices)
    gl.uniform3fv(program.at('u_shift'), shifts)
    gl.uniform1f(program.at('u_pattern_blend'), zoom - level)
  }

  private targetSize(gl: WebGL2RenderingContext) {
    const { drawingBufferWidth, drawingBufferHeight } = gl
    const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (drawingBufferWidth * drawingBufferHeight)))
    return { width: Math.ceil(drawingBufferWidth * scale), height: Math.ceil(drawingBufferHeight * scale) }
  }
}

import type { Material, Primitive } from 'cesium'
import { meanOverGrid, windAt, type WeatherGrid } from '@/frontend/domain/grid'
import { CLOUD_LEVEL_ALTITUDES, QUALITIES, type CloudSettings, type QualityMode } from '@/frontend/domain/immersion'
import { GLOBE_LAYER_IDS, type LayerState } from '@/frontend/domain/layers'
import { cloudNoise } from '@/frontend/domain/noise'
import { mercatorY } from '@/frontend/domain/projection'
import { CLOUD_BANDS, CLOUD_LEVELS, HIGHEST_TOP, type CloudLayerId, type ObservedSky } from '@/frontend/domain/satellite'
import type { GridVariable } from '@/shared/forecast'
import { gridStep, type BBox } from '@/shared/grid'
import type { Globe } from './create-globe'
import type { CloudShade } from './light'

interface CloudLevel {
  /** Base of the level and its thickness, in metres. */
  altitude: number
  thickness: number
  opacity: number
  /** Elongation of the shapes: round for cumulus, drawn out for cirrus. */
  stretch: number
}

const LEVELS: Record<CloudLayerId, CloudLevel> = {
  'clouds-low': { altitude: CLOUD_LEVEL_ALTITUDES.low, thickness: 1100, opacity: 1, stretch: 1 },
  'clouds-mid': { altitude: CLOUD_LEVEL_ALTITUDES.mid, thickness: 1300, opacity: 0.9, stretch: 1.6 },
  'clouds-high': { altitude: CLOUD_LEVEL_ALTITUDES.high, thickness: 700, opacity: 0.7, stretch: 3 },
}

const NOISE_PX = 256
/** Grid cells covered by one repetition of the pattern. */
const CELLS_PER_TILE = 7
/**
 * Levels of the weather grid whose cells give the pattern its sizes, each a quarter of the one before. They never
 * change with the zoom: a closer view adds a smaller size to the same clouds.
 */
const PATTERN_LEVELS = [1, 3, 5, 7]
const KM_PER_DEGREE = 111.32
/** Seconds of wind shown per second: real clouds would look still. */
const DRIFT_SPEEDUP = 900

/**
 * `cover` holds the forecast cover, `noise` the pattern. A pixel is cloudy where the pattern
 * exceeds 1 − cover, so 60 % of cover fills 60 % of the ground. The upper sheets keep only the
 * heart of each cloud, which gives it a rounded top.
 */
const FORECAST_SHADER = `
uniform sampler2D cover;
uniform sampler2D noise;
uniform vec2 repeat;
uniform vec2 offset;
uniform vec4 strength;
uniform float height;
uniform float opacity;
uniform vec3 tint;

// Sum of the sizes of the pattern. Like each of them, it is above 1 - c over the share c of the ground.
float patternAt(vec2 place) {
  float sum = 0.0;
  for (int i = 0; i < 4; i++) {
    float share = clamp(texture(noise, fract(place + float(i) * vec2(0.37, 0.61))).r, 0.02, 0.98);
    sum += strength[i] * log(share / (1.0 - share));
    place *= 4.0;
  }
  return 1.0 / (1.0 + exp(-sum));
}

czm_material czm_getMaterial(czm_materialInput materialInput) {
  vec2 st = materialInput.st;
  float amount = texture(cover, st).r;
  float pattern = patternAt(st * repeat + offset);
  float edge = 1.0 - amount * (1.0 - 0.55 * height);
  float cloud = smoothstep(edge - 0.1, edge + 0.22, pattern) * smoothstep(0.03, 0.15, amount);
  vec2 border = smoothstep(0.0, 0.08, st) * smoothstep(0.0, 0.08, 1.0 - st);

  czm_material material = czm_getDefaultMaterial(materialInput);
  material.diffuse = tint * mix(0.86, 1.0, max(height, pattern));
  material.alpha = cloud * opacity * border.x * border.y;
  return material;
}`

/**
 * Clouds seen by the satellite: `sky` holds their cover, their brightness and the height of their top. A cloud
 * between two sheets is shared between them, so that it floats at its own height.
 */
const OBSERVED_SHADER = `
uniform sampler2D sky;
uniform float altitude;
uniform float spacing;
uniform float lowest;
uniform float highest;
uniform float opacity;
uniform vec3 tint;

czm_material czm_getMaterial(czm_materialInput materialInput) {
  vec3 seen = texture(sky, materialInput.st).rgb;
  float top = clamp(seen.b * ${HIGHEST_TOP.toFixed(1)}, lowest, highest);
  float share = max(0.0, 1.0 - abs(top - altitude) / spacing);

  czm_material material = czm_getDefaultMaterial(materialInput);
  material.diffuse = tint * seen.g;
  material.alpha = 1.0 - pow(1.0 - 0.98 * seen.r * opacity, share);
  return material;
}`

interface Sheet {
  layer: CloudLayerId
  primitive: Primitive
  material: Material
}

export interface CloudScene {
  grid: WeatherGrid | null
  /** Clouds seen by the satellite. When there are some, they replace those of the forecast. */
  observed: ObservedSky | null
  timeIndex: number
  layers: LayerState[]
  shade: CloudShade
  settings: CloudSettings
  quality: QualityMode
  exaggeration: number
}

/** Each cloud level is a stack of translucent sheets laid at its altitude, drawn on the graphics card. */
export class CloudField {
  private sheets: Sheet[] = []
  private builtFor = ''
  private readonly patterns = new Map<CloudLayerId, HTMLCanvasElement>()
  /** Position of the pattern: its anchor on the ground, plus the way travelled with the wind. */
  private anchor = { x: 0, y: 0 }
  private travelled = { x: 0, y: 0 }
  private velocity = { x: 0, y: 0 }
  private drift = 0
  private stopDrift: (() => void) | null = null

  constructor(private readonly globe: Globe) {}

  update({ grid, observed, timeIndex, layers, shade, settings, quality, exaggeration }: CloudScene) {
    const visible = layers.flatMap(({ id, visible: shown, opacity }) => (shown && isCloud(id) ? [{ id, opacity }] : []))
    const ids = visible.map(({ id }) => id)
    this.build(observed ?? grid, observed !== null, ids, QUALITIES[quality].cloudSheets, exaggeration)
    if (observed) this.showObserved(observed, visible, shade)
    else if (grid) this.showForecast(grid, timeIndex, visible, shade, settings, QUALITIES[quality].cloudDensity)
    else this.globe.widget.scene.requestRender()
  }

  private showObserved(sky: ObservedSky, visible: ShownCloud[], shade: CloudShade) {
    const images = new Map(visible.map(({ id }) => [id, drawSky(sky, id)]))
    const tint = new this.globe.library.Cartesian3(shade.brightness, shade.brightness, shade.brightness)
    for (const { layer, material } of this.sheets) Object.assign(material.uniforms, { sky: images.get(layer), tint })
    this.afterNextFrame(() => {
      for (const { layer, material } of this.sheets) {
        material.uniforms.opacity = visible.find(({ id }) => id === layer)!.opacity * shade.visibility
      }
    })
  }

  private showForecast(
    grid: WeatherGrid,
    timeIndex: number,
    visible: ShownCloud[],
    shade: CloudShade,
    settings: CloudSettings,
    density: number,
  ) {
    const { library } = this.globe
    const { west, south, east, north, cols } = grid
    const largest = gridStep(PATTERN_LEVELS[0])
    const tile = {
      x: largest.lng * CELLS_PER_TILE * settings.scale,
      y: largest.lat * CELLS_PER_TILE * settings.scale,
    }
    // The next size starts to show one level before its own.
    const strengths = PATTERN_LEVELS.map((level) => {
      const cells = gridStep(level).lng / ((east - west) / (cols - 1))
      return cells >= 1 || level === PATTERN_LEVELS[0] ? 1 : cells >= 0.5 ? 0.6 : 0
    })
    const together = Math.hypot(...strengths)
    // Tied to the ground: the shapes stay in place when the zone changes.
    this.anchor = { x: west / tile.x, y: south / tile.y }
    this.velocity = driftVelocity(grid, timeIndex, tile)

    const { sheets } = this
    const covers = new Map(visible.map(({ id }) => [id, drawCover(grid, id, timeIndex)]))
    const opacities = sheets.map(({ layer, material }) => {
      const level = LEVELS[layer]
      const count = sheets.filter((sheet) => sheet.layer === layer).length
      const { opacity } = visible.find(({ id }) => id === layer)!
      const total = Math.min(0.97, opacity * level.opacity * shade.visibility * density)
      Object.assign(material.uniforms, {
        cover: covers.get(layer),
        noise: this.pattern(layer),
        repeat: new library.Cartesian2((east - west) / tile.x, (north - south) / tile.y),
        strength: library.Cartesian4.fromArray(strengths.map((strength) => strength / together)),
        tint: new library.Cartesian3(shade.brightness, shade.brightness, shade.brightness),
      })
      // Sheets add up: each one takes its share so that the stack reaches the wanted opacity.
      return 1 - (1 - total) ** (1 / count)
    })
    this.moveTo()
    this.afterNextFrame(() => {
      sheets.forEach(({ material }, index) => (material.uniforms.opacity = opacities[index]))
    })
  }

  /** Cesium sends new images to the graphics card one frame late: until then the sheets must not show. */
  private afterNextFrame(apply: () => void) {
    const { scene } = this.globe.widget
    const stop = scene.postRender.addEventListener(() => {
      stop()
      apply()
      scene.requestRender()
    })
    scene.requestRender()
  }

  /** Zero stops the clouds and brings them back to their place. */
  setDrift(drift: number) {
    const { scene } = this.globe.widget
    this.drift = drift
    if (drift === 0) {
      this.stopDrift?.()
      this.stopDrift = null
      this.travelled = { x: 0, y: 0 }
      this.moveTo()
    } else {
      let last = performance.now()
      this.stopDrift ??= scene.preRender.addEventListener(() => {
        const now = performance.now()
        const seconds = Math.min(0.1, (now - last) / 1000) * this.drift
        last = now
        this.travelled.x += this.velocity.x * seconds
        this.travelled.y += this.velocity.y * seconds
        this.moveTo()
        scene.requestRender()
      })
    }
    scene.requestRender()
  }

  private moveTo() {
    const { Cartesian2 } = this.globe.library
    // The pattern moves with the wind, so it is read from upwind.
    const offset = new Cartesian2(this.anchor.x - this.travelled.x, this.anchor.y - this.travelled.y)
    for (const { material } of this.sheets) if ('offset' in material.uniforms) material.uniforms.offset = offset
  }

  /** Geometry only depends on the zone and on the stack: changing the hour does not rebuild it. */
  private build(area: BBox | null, observed: boolean, ids: CloudLayerId[], count: number, exaggeration: number) {
    const { library, widget } = this.globe
    const { primitives } = widget.scene
    const key = area
      ? [observed, area.west, area.south, area.east, area.north, ids, count, exaggeration].join('|')
      : ''
    if (key === this.builtFor) return
    this.builtFor = key
    for (const { primitive } of this.sheets) primitives.remove(primitive)
    this.sheets = []
    if (!area) return

    const rectangle = library.Rectangle.fromDegrees(area.west, area.south, area.east, area.north)
    for (const layer of ids) {
      for (let i = 0; i < count; i++) {
        const { altitude, fabric } = observed ? this.observedSheet(layer, i, count) : this.forecastSheet(layer, i, count)
        const material = new library.Material({ translucent: true, fabric })
        const primitive = primitives.add(
          new library.Primitive({
            geometryInstances: new library.GeometryInstance({
              geometry: new library.RectangleGeometry({
                rectangle,
                // Raised with the relief, so that a summit stays on the right side of the clouds.
                height: altitude * exaggeration,
                vertexFormat: library.EllipsoidSurfaceAppearance.VERTEX_FORMAT,
              }),
            }),
            appearance: new library.EllipsoidSurfaceAppearance({ material, flat: true, aboveGround: false }),
            asynchronous: false,
          }),
        )
        this.sheets.push({ layer, primitive, material })
      }
    }
  }

  // Types and starting values of the shader inputs. A sheet stays clear until its images are ready.

  private forecastSheet(layer: CloudLayerId, index: number, count: number) {
    const { Cartesian2, Cartesian3, Cartesian4 } = this.globe.library
    const { altitude, thickness } = LEVELS[layer]
    const height = count > 1 ? index / (count - 1) : 0.3
    const uniforms = {
      cover: emptyCanvas(1, 1),
      noise: emptyCanvas(1, 1),
      repeat: new Cartesian2(1, 1),
      offset: new Cartesian2(),
      strength: new Cartesian4(),
      height,
      opacity: 0,
      tint: new Cartesian3(1, 1, 1),
    }
    return { altitude: altitude + thickness * height, fabric: { uniforms, source: FORECAST_SHADER } }
  }

  private observedSheet(layer: CloudLayerId, index: number, count: number) {
    const { Cartesian3 } = this.globe.library
    const [from, to] = CLOUD_BANDS[layer]
    const spacing = (to - from) / count
    const altitude = from + (index + 0.5) * spacing
    const uniforms = {
      sky: emptyCanvas(1, 1),
      altitude,
      spacing,
      // The first and the last sheets take all that is beyond them.
      lowest: from + 0.5 * spacing,
      highest: to - 0.5 * spacing,
      opacity: 0,
      tint: new Cartesian3(1, 1, 1),
    }
    return { altitude, fabric: { uniforms, source: OBSERVED_SHADER } }
  }

  private pattern(layer: CloudLayerId): HTMLCanvasElement {
    let canvas = this.patterns.get(layer)
    if (!canvas) {
      const seed = GLOBE_LAYER_IDS.indexOf(layer) * 10
      canvas = grayscale(NOISE_PX, NOISE_PX, cloudNoise(NOISE_PX, LEVELS[layer].stretch, seed))
      this.patterns.set(layer, canvas)
    }
    return canvas
  }
}

interface ShownCloud {
  id: CloudLayerId
  opacity: number
}

const isCloud = (id: string): id is CloudLayerId => id in LEVELS

/** Mean wind of the zone at 10 m, in repetitions of the pattern per second. */
function driftVelocity(grid: WeatherGrid, timeIndex: number, tile: { x: number; y: number }) {
  const wind = windAt({ base: grid, hazards: null, upperWind: null, environment: null }, '10m')
  const mean = (field: Float32Array | undefined) => meanOverGrid({ grid, field, timeIndex }) ?? 0
  const degreesPerSecond = DRIFT_SPEEDUP / 3600 / KM_PER_DEGREE
  const cosLat = Math.cos((((grid.south + grid.north) / 2) * Math.PI) / 180)
  return {
    x: (mean(wind?.east) * degreesPerSecond) / cosLat / tile.x,
    y: (mean(wind?.north) * degreesPerSecond) / tile.y,
  }
}

const SMOOTHING = 8
const COVERS = {
  'clouds-low': 'cloud_cover_low',
  'clouds-mid': 'cloud_cover_mid',
  'clouds-high': 'cloud_cover_high',
} as const satisfies Record<CloudLayerId, GridVariable>

/** Forecast cover as a small grey image, north at the top, enlarged so that cells do not show. */
function drawCover(grid: WeatherGrid, id: CloudLayerId, timeIndex: number): HTMLCanvasElement {
  const start = timeIndex * grid.cells
  const cover = grid.values[COVERS[id]]?.subarray(start, start + grid.cells) ?? new Float32Array(grid.cells)
  // A missing value is drawn as a clear sky.
  const cells = grayscale(grid.cols, grid.rows, cover.map((percent) => (percent || 0) / 100))
  const canvas = emptyCanvas(grid.cols * SMOOTHING, grid.rows * SMOOTHING)
  const context = canvas.getContext('2d')
  if (context) {
    context.imageSmoothingQuality = 'high'
    context.drawImage(cells, 0, 0, canvas.width, canvas.height)
  }
  return canvas
}

/**
 * One level of the clouds seen by the satellite, as colours: cover, brightness, height of the top. The globe
 * spaces the latitudes evenly, unlike the map: rows are taken where they belong.
 */
function drawSky(sky: ObservedSky, id: CloudLayerId): HTMLCanvasElement {
  const { width, height, pixels, tops, north, south } = sky
  const rank = CLOUD_LEVELS.indexOf(id)
  const canvas = emptyCanvas(width, height)
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const image = context.createImageData(width, height)
  const [top, bottom] = [mercatorY(north), mercatorY(south)]
  for (let y = 0; y < height; y++) {
    const lat = north + ((south - north) * (y + 0.5)) / height
    const position = (mercatorY(lat) - top) / (bottom - top)
    const row = Math.min(height - 1, Math.floor(position * height)) * width
    const topRow = Math.min(tops.height - 1, Math.floor(position * tops.height)) * tops.width
    for (let x = 0; x < width; x++) {
      const from = (row + x) * 4
      const to = (y * width + x) * 4
      image.data[to] = pixels[from + rank]
      image.data[to + 1] = pixels[from + 3]
      image.data[to + 2] = tops.values[topRow + Math.floor((x * tops.width) / width)]
      image.data[to + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  return canvas
}

function emptyCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function grayscale(width: number, height: number, values: Float32Array): HTMLCanvasElement {
  const canvas = emptyCanvas(width, height)
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const image = context.createImageData(width, height)
  values.forEach((value, index) => image.data.set([value * 255, value * 255, value * 255, 255], index * 4))
  context.putImageData(image, 0, 0)
  return canvas
}

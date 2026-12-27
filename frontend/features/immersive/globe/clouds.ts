import type { Material, Primitive } from 'cesium'
import type { WeatherGrid } from '@/frontend/domain/grid'
import { CLOUD_LEVEL_ALTITUDES, QUALITIES, type CloudSettings, type QualityMode } from '@/frontend/domain/immersion'
import { GLOBE_LAYER_IDS, LAYERS, type LayerId, type LayerState } from '@/frontend/domain/layers'
import { cloudNoise } from '@/frontend/domain/noise'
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

const LEVELS: Partial<Record<LayerId, CloudLevel>> = {
  'clouds-low': { altitude: CLOUD_LEVEL_ALTITUDES.low, thickness: 1100, opacity: 1, stretch: 1 },
  'clouds-mid': { altitude: CLOUD_LEVEL_ALTITUDES.mid, thickness: 1300, opacity: 0.9, stretch: 1.6 },
  'clouds-high': { altitude: CLOUD_LEVEL_ALTITUDES.high, thickness: 700, opacity: 0.7, stretch: 3 },
}

const NOISE_PX = 256
/** Grid cells covered by one repetition of the pattern. */
const CELLS_PER_TILE = 7
const KM_PER_DEGREE = 111.32
/** Seconds of wind shown per second: real clouds would look still. */
const DRIFT_SPEEDUP = 900

/**
 * `cover` holds the forecast cover, `noise` the pattern. A pixel is cloudy where the pattern
 * exceeds 1 − cover, so 60 % of cover fills 60 % of the ground. The upper sheets keep only the
 * heart of each cloud, which gives it a rounded top.
 */
const SHADER = `
uniform sampler2D cover;
uniform sampler2D noise;
uniform vec2 repeat;
uniform vec2 offset;
uniform float height;
uniform float opacity;
uniform vec3 tint;

czm_material czm_getMaterial(czm_materialInput materialInput) {
  vec2 st = materialInput.st;
  float amount = texture(cover, st).r;
  float pattern = texture(noise, fract(st * repeat + offset)).r;
  float edge = 1.0 - amount * (1.0 - 0.55 * height);
  float cloud = smoothstep(edge - 0.1, edge + 0.22, pattern) * smoothstep(0.03, 0.15, amount);
  vec2 border = smoothstep(0.0, 0.08, st) * smoothstep(0.0, 0.08, 1.0 - st);

  czm_material material = czm_getDefaultMaterial(materialInput);
  material.diffuse = tint * mix(0.86, 1.0, max(height, pattern));
  material.alpha = cloud * opacity * border.x * border.y;
  return material;
}`

interface Sheet {
  layer: LayerId
  primitive: Primitive
  material: Material
}

export interface CloudScene {
  grid: WeatherGrid | null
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
  private readonly patterns = new Map<LayerId, HTMLCanvasElement>()
  /** Position of the pattern: its anchor on the ground, plus the way travelled with the wind. */
  private anchor = { x: 0, y: 0 }
  private travelled = { x: 0, y: 0 }
  private velocity = { x: 0, y: 0 }
  private drift = 0
  private stopDrift: (() => void) | null = null

  constructor(private readonly globe: Globe) {}

  update({ grid, timeIndex, layers, shade, settings, quality, exaggeration }: CloudScene) {
    const visible = layers.filter((layer) => layer.visible && GLOBE_LAYER_IDS.includes(layer.id))
    this.build(grid, visible.map((layer) => layer.id), QUALITIES[quality].cloudSheets, exaggeration)
    if (!grid) {
      this.globe.widget.scene.requestRender()
      return
    }

    const { library } = this.globe
    const { west, south, east, north, cols, rows } = grid
    const tile = {
      x: ((east - west) / (cols - 1)) * CELLS_PER_TILE * settings.scale,
      y: ((north - south) / (rows - 1)) * CELLS_PER_TILE * settings.scale,
    }
    // Tied to the ground: the shapes stay in place when the zone changes.
    this.anchor = { x: west / tile.x, y: south / tile.y }
    this.velocity = meanWind(grid, timeIndex, tile)

    const { sheets } = this
    const covers = new Map(visible.map(({ id }) => [id, drawCover(grid, id, timeIndex)]))
    const density = settings.density * QUALITIES[quality].cloudDensity
    const opacities = sheets.map(({ layer, material }) => {
      const level = LEVELS[layer]!
      const count = sheets.filter((sheet) => sheet.layer === layer).length
      const { opacity } = visible.find(({ id }) => id === layer)!
      const total = Math.min(0.97, opacity * level.opacity * shade.visibility * density)
      Object.assign(material.uniforms, {
        cover: covers.get(layer),
        noise: this.pattern(layer),
        repeat: new library.Cartesian2((east - west) / tile.x, (north - south) / tile.y),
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
    for (const { material } of this.sheets) material.uniforms.offset = offset
  }

  /** Geometry only depends on the zone and on the stack: changing the hour does not rebuild it. */
  private build(grid: WeatherGrid | null, ids: LayerId[], count: number, exaggeration: number) {
    const { library, widget } = this.globe
    const { primitives } = widget.scene
    const key = grid ? [grid.west, grid.south, grid.east, grid.north, ids, count, exaggeration].join('|') : ''
    if (key === this.builtFor) return
    this.builtFor = key
    for (const { primitive } of this.sheets) primitives.remove(primitive)
    this.sheets = []
    if (!grid) return

    const rectangle = library.Rectangle.fromDegrees(grid.west, grid.south, grid.east, grid.north)
    for (const layer of ids) {
      const { altitude, thickness } = LEVELS[layer]!
      for (let i = 0; i < count; i++) {
        const height = count > 1 ? i / (count - 1) : 0.3
        const material = new library.Material({
          translucent: true,
          fabric: { uniforms: { ...this.placeholders(), height }, source: SHADER },
        })
        const primitive = primitives.add(
          new library.Primitive({
            geometryInstances: new library.GeometryInstance({
              geometry: new library.RectangleGeometry({
                rectangle,
                // Raised with the relief, so that a summit stays on the right side of the clouds.
                height: (altitude + thickness * height) * exaggeration,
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

  /** Types and starting values of the shader inputs. The sheet stays clear until its images are ready. */
  private placeholders() {
    const { Cartesian2, Cartesian3 } = this.globe.library
    const empty = document.createElement('canvas')
    empty.width = empty.height = 1
    return {
      cover: empty,
      noise: empty,
      repeat: new Cartesian2(1, 1),
      offset: new Cartesian2(),
      opacity: 0,
      tint: new Cartesian3(1, 1, 1),
    }
  }

  private pattern(layer: LayerId): HTMLCanvasElement {
    let canvas = this.patterns.get(layer)
    if (!canvas) {
      const seed = GLOBE_LAYER_IDS.indexOf(layer) * 10
      canvas = grayscale(NOISE_PX, NOISE_PX, cloudNoise(NOISE_PX, LEVELS[layer]!.stretch, seed))
      this.patterns.set(layer, canvas)
    }
    return canvas
  }
}

/** Mean wind of the zone, in repetitions of the pattern per second. */
function meanWind(grid: WeatherGrid, timeIndex: number, tile: { x: number; y: number }) {
  const start = timeIndex * grid.cells
  const mean = (field: Float32Array) => {
    const known = field.subarray(start, start + grid.cells).filter((value) => !Number.isNaN(value))
    return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : 0
  }
  const degreesPerSecond = DRIFT_SPEEDUP / 3600 / KM_PER_DEGREE
  const cosLat = Math.cos((((grid.south + grid.north) / 2) * Math.PI) / 180)
  return {
    x: (mean(grid.windEast) * degreesPerSecond) / cosLat / tile.x,
    y: (mean(grid.windNorth) * degreesPerSecond) / tile.y,
  }
}

const SMOOTHING = 8

/** Forecast cover as a small grey image, north at the top, enlarged so that cells do not show. */
function drawCover(grid: WeatherGrid, id: LayerId, timeIndex: number): HTMLCanvasElement {
  const start = timeIndex * grid.cells
  const cover = grid.values[LAYERS[id].variable].subarray(start, start + grid.cells)
  const cells = grayscale(grid.cols, grid.rows, cover.map((percent) => (percent || 0) / 100))
  const canvas = document.createElement('canvas')
  canvas.width = grid.cols * SMOOTHING
  canvas.height = grid.rows * SMOOTHING
  const context = canvas.getContext('2d')
  if (context) {
    context.imageSmoothingQuality = 'high'
    context.drawImage(cells, 0, 0, canvas.width, canvas.height)
  }
  return canvas
}

function grayscale(width: number, height: number, values: Float32Array): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const image = context.createImageData(width, height)
  values.forEach((value, index) => image.data.set([value * 255, value * 255, value * 255, 255], index * 4))
  context.putImageData(image, 0, 0)
  return canvas
}

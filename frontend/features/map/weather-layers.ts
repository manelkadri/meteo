import type { ExpressionSpecification, GeoJSONSource, ImageSource, Map as MapLibreMap } from 'maplibre-gl'
import { VIGILANCE_COLORS } from '@/frontend/domain/chart-colors'
import { cellPosition, fieldAt, symbolStep, type WeatherGrids, type WindField } from '@/frontend/domain/grid'
import { IMAGE_LAYER_IDS, LAYERS, layersIn, type LayerId, type LayerState } from '@/frontend/domain/layers'
import type { IsLand } from '@/frontend/domain/land'
import type { ObservedFlashes } from '@/frontend/domain/lightning'
import { rgbaCss, samplePalette } from '@/frontend/domain/palette'
import type { Zones } from '@/frontend/domain/vigilance'
import { CLOUD_LEVELS, type ObservedSky } from '@/frontend/domain/satellite'
import type { BBox } from '@/shared/grid'
import type { Theme } from '@/shared/theme'
import { CloudLayer, CloudScene } from './cloud-layer'
import { clearLayer, drawFlashes, drawLayer } from './draw-layer'
import { EMPTY_FEATURES, OUTLINE_LAYER } from './map-style'
import { WindLayer, type WindState } from './wind-layer'

const layerIdOf = (id: LayerId) => `weather-${id}`
const ARROW_LAYER = layerIdOf('wind')
const ZONE_LAYER = layerIdOf('vigilance')
/** Outline of the zones, always just above them. */
const ZONE_EDGE_LAYER = `${ZONE_LAYER}-edge`

/** The layers of MapLibre that draw one layer of the list, each with the property and the value of its opacity. */
function partsOf(id: LayerId, opacity: number) {
  if (id !== 'vigilance') return [[layerIdOf(id), id === 'wind' ? 'icon-opacity' : 'raster-opacity', opacity] as const]
  // Close up, a department fills the screen: its outline is enough, and the weather can be read again.
  const fill: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 6, opacity, 8, opacity * 0.2]
  return [[ZONE_LAYER, 'fill-opacity', fill] as const, [ZONE_EDGE_LAYER, 'line-opacity', opacity] as const]
}

/** What the layers show at one hour. */
export interface WeatherData {
  grids: WeatherGrids
  time: string | null
  /** Null while the wind of the chosen height is on its way. */
  wind: WindField | null
  /** Null at an hour that the satellite has not seen. */
  flashes: ObservedFlashes | null
  land: IsLand | null
  theme: Theme
}

type Corners = [[number, number], [number, number], [number, number], [number, number]]

/** Speeds (km/h) at which the arrow stands out more. */
const ARROW_SPEEDS = [0, 10, 20, 35, 55, 80]

function drawArrow(color: string, edge: string): ImageData {
  const size = 64
  const canvas = new OffscreenCanvas(size, size)
  const context = canvas.getContext('2d')!
  context.translate(size / 2, size / 2)
  const shape = new Path2D('M0 -23 L13 -4 L5 -4 L5 21 L-5 21 L-5 -4 L-13 -4 Z')
  context.lineJoin = 'round'
  context.lineWidth = 6
  context.strokeStyle = edge
  context.stroke(shape)
  context.fillStyle = color
  context.fill(shape)
  return context.getImageData(0, 0, size, size)
}

/** Stripes: a plain colour would be taken for a temperature, and would hide it. They do not lean like the rain. */
function drawStripes(color: string): ImageData {
  const size = 24
  const canvas = new OffscreenCanvas(size, size)
  const context = canvas.getContext('2d')!
  context.globalAlpha = 0.28
  context.fillStyle = color
  context.fillRect(0, 0, size, size)
  context.globalAlpha = 1
  context.strokeStyle = color
  context.lineWidth = 4
  // The two others complete the corners, so that the tiles join.
  for (const shift of [-size, 0, size]) {
    context.moveTo(shift - 5, -5)
    context.lineTo(shift + size + 5, size + 5)
  }
  context.stroke()
  return context.getImageData(0, 0, size, size)
}

function windFeatures({ grid, ...wind }: WindField, time: string | null): GeoJSON.FeatureCollection {
  const timeIndex = time === null ? -1 : grid.times.indexOf(time)
  if (timeIndex < 0) return EMPTY_FEATURES
  const start = timeIndex * grid.cells
  const step = symbolStep(grid)
  const features: GeoJSON.Feature[] = []
  for (let cell = 0; cell < grid.cells; cell++) {
    if ((cell % grid.cols) % step > 0 || Math.floor(cell / grid.cols) % step > 0) continue
    const speed = wind.speed[start + cell]
    const direction = wind.direction[start + cell]
    if (Number.isNaN(speed) || Number.isNaN(direction)) continue
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: cellPosition(grid, cell) },
      // The arrow points where the wind goes.
      properties: { speed: Math.round(speed), rotation: direction + 180 },
    })
  }
  return { type: 'FeatureCollection', features }
}

function fieldOf(id: LayerId, { grids, time }: WeatherData) {
  const { variable } = LAYERS[id]
  return variable && fieldAt(grids, variable, time)
}

/** Draws the weather layers of one MapLibre map. They are all in its stack: their order is the order of the list. */
export class WeatherLayers {
  private readonly canvases = new Map<LayerId, HTMLCanvasElement>()
  private readonly wind: WindLayer
  private readonly sky: CloudScene
  private readonly clouds: Map<LayerId, CloudLayer>
  private stack: LayerState[] = []
  private arrows = EMPTY_FEATURES
  /** Outline then level of each zone on the map. */
  private zones: unknown[] = []
  /** Null before the first drawing. */
  private theme: Theme | null = null

  constructor(private readonly map: MapLibreMap) {
    this.wind = new WindLayer(layerIdOf('wind-particles'), map)
    this.sky = new CloudScene(map)
    this.clouds = new Map(CLOUD_LEVELS.map((id) => [id, new CloudLayer(layerIdOf(id), id, this.sky)]))
    for (const layer of [...this.clouds.values(), this.wind]) map.addLayer(layer, OUTLINE_LAYER)

    for (const level of [3, 4] as const) {
      map.addImage(`zone-${level}`, drawStripes(VIGILANCE_COLORS[level]), { pixelRatio: 2 })
    }
    map.addSource(ZONE_LAYER, { type: 'geojson', data: EMPTY_FEATURES })
    map.addLayer(
      {
        id: ZONE_LAYER,
        type: 'fill',
        source: ZONE_LAYER,
        // Abroad, zones can overlap: the red ones are on top.
        layout: { 'fill-sort-key': ['get', 'level'] },
        paint: { 'fill-pattern': ['match', ['get', 'level'], 4, 'zone-4', 'zone-3'], 'fill-antialias': false },
      },
      OUTLINE_LAYER,
    )
    map.addLayer(
      {
        id: ZONE_EDGE_LAYER,
        type: 'line',
        source: ZONE_LAYER,
        // Red over orange on the side that they share.
        layout: { 'line-sort-key': ['get', 'level'], 'line-join': 'round' },
        paint: {
          'line-color': ['match', ['get', 'level'], 4, VIGILANCE_COLORS[4], VIGILANCE_COLORS[3]],
          'line-width': ['match', ['get', 'level'], 4, 2.5, 1.2],
        },
      },
      OUTLINE_LAYER,
    )

    const [first, ...others] = ARROW_SPEEDS
    map.addSource(ARROW_LAYER, { type: 'geojson', data: EMPTY_FEATURES })
    map.addLayer(
      {
        id: ARROW_LAYER,
        type: 'symbol',
        source: ARROW_LAYER,
        layout: {
          'icon-image': [
            'step',
            ['get', 'speed'],
            `wind-${first}`,
            ...others.flatMap((speed) => [speed, `wind-${speed}`]),
          ] as never,
          'icon-size': ['interpolate', ['linear'], ['get', 'speed'], 0, 0.3, 20, 0.38, 45, 0.48, 80, 0.6],
          'icon-rotate': ['get', 'rotation'],
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
      OUTLINE_LAYER,
    )
  }

  /** Redraws the visible fields. Called when the data, the hour or the set of visible layers changes. */
  drawData(data: WeatherData, visible: ReadonlySet<LayerId>) {
    for (const id of IMAGE_LAYER_IDS) if (visible.has(id)) this.drawImage(id, data)
    for (const [id, layer] of this.clouds) if (visible.has(id)) layer.setField(fieldOf(id, data))
    this.setTheme(data.theme)
    const arrows = visible.has('wind') && data.wind ? windFeatures(data.wind, data.time) : EMPTY_FEATURES
    if (arrows !== this.arrows) this.map.getSource<GeoJSONSource>(ARROW_LAYER)?.setData(arrows)
    this.arrows = arrows
  }

  /** Arrows and clouds. The other layers are drawn again with their data. */
  private setTheme(theme: Theme) {
    if (theme === this.theme) return
    this.sky.setTheme(theme)
    const { stops, edge = '#ffffff' } = layersIn(theme).wind
    for (const speed of ARROW_SPEEDS) {
      const image = drawArrow(rgbaCss(samplePalette(stops, speed + 5)), edge)
      if (this.theme) this.map.updateImage(`wind-${speed}`, image)
      else this.map.addImage(`wind-${speed}`, image)
    }
    this.theme = theme
  }

  private drawImage(id: LayerId, data: WeatherData) {
    const def = layersIn(data.theme)[id]
    const canvas = this.canvases.get(id) ?? document.createElement('canvas')
    this.canvases.set(id, canvas)
    let area: BBox | null = null
    if (id === 'lightning') {
      const { flashes, grids } = data
      if (flashes && grids.base) drawFlashes(def, flashes, grids.base, canvas)
      area = flashes
    } else {
      const field = fieldOf(id, data)
      if (field) drawLayer(def, field, canvas, data.land)
      area = field?.grid ?? null
    }

    const layerId = layerIdOf(id)
    if (!area) {
      // Nothing to show at this hour: the former image must not stay.
      clearLayer(canvas)
      this.map.getSource<ImageSource>(layerId)?.updateImage({ image: canvas })
      return
    }
    const coordinates: Corners = [
      [area.west, area.north],
      [area.east, area.north],
      [area.east, area.south],
      [area.west, area.south],
    ]
    if (!this.map.getSource(layerId)) {
      this.map.addSource(layerId, { type: 'image', coordinates })
      this.map.addLayer(
        { id: layerId, type: 'raster', source: layerId, paint: { 'raster-fade-duration': 0 } },
        OUTLINE_LAYER,
      )
      // The new layer has to take its place among the others.
      this.applyStack(this.stack)
    }
    this.map.getSource<ImageSource>(layerId)?.updateImage({ image: canvas, coordinates })
  }

  /** Zones in orange and in red. They do not wait for the forecast. */
  setZones(zones: Zones) {
    // From one hour to the next they are often the same, and the outlines of the whole world are heavy to send.
    const drawn = zones.features.map(({ geometry, properties }) => [geometry.coordinates, properties.level]).flat()
    if (drawn.length === this.zones.length && drawn.every((value, index) => value === this.zones[index])) return
    this.zones = drawn
    this.map.getSource<GeoJSONSource>(ZONE_LAYER)?.setData(zones)
  }

  setWind(state: WindState) {
    this.wind.update(state)
  }

  /** Clouds seen by the satellite, or null for those of the forecast. */
  setObservedSky(sky: ObservedSky | null) {
    this.sky.setObserved(sky)
  }

  /** The sun of the selected hour lights the clouds. */
  setSun(azimuthDeg: number, altitudeDeg: number) {
    this.sky.setSun(azimuthDeg, altitudeDeg)
  }

  /** Visibility, opacity and stacking order: no data is redrawn. */
  applyStack(layers: LayerState[]) {
    this.stack = layers
    // From the bottom to the top, each layer is placed just under the outline.
    for (const { id, visible, opacity } of layers.toReversed()) {
      const drawnByUs = id === 'wind-particles' ? this.wind : this.clouds.get(id)
      for (const [layerId, property, value] of partsOf(id, opacity)) {
        if (!this.map.getLayer(layerId)) continue
        this.map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')
        if (drawnByUs) drawnByUs.opacity = opacity
        else this.map.setPaintProperty(layerId, property, value)
        this.map.moveLayer(layerId, OUTLINE_LAYER)
      }
    }
    this.map.triggerRepaint()
  }
}

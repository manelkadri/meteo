import type { GeoJSONSource, ImageSource, Map as MapLibreMap } from 'maplibre-gl'
import { cellPosition, type WeatherGrid } from '@/frontend/domain/grid'
import { LAYERS, RASTER_LAYER_IDS, type LayerId, type LayerState } from '@/frontend/domain/layers'
import { drawField } from '@/frontend/domain/palette'
import { EMPTY_FEATURES, OUTLINE_LAYER } from './map-style'

const WIND_LAYER = 'weather-wind'
const layerIdOf = (id: LayerId) => `weather-${id}`

type Corners = [[number, number], [number, number], [number, number], [number, number]]

/** Speeds (km/h) at which the arrow changes colour, darker than the raster palette to stay readable. */
const ARROWS: [minSpeed: number, color: string][] = [
  [0, '#3e7c96'],
  [10, '#1f8aa3'],
  [20, '#d08a12'],
  [35, '#dc6836'],
  [55, '#ab2d44'],
  [80, '#7c1f3e'],
]

function drawArrow(color: string): ImageData {
  const size = 64
  const canvas = new OffscreenCanvas(size, size)
  const context = canvas.getContext('2d')!
  context.translate(size / 2, size / 2)
  const shape = new Path2D('M0 -23 L13 -4 L5 -4 L5 21 L-5 21 L-5 -4 L-13 -4 Z')
  context.lineJoin = 'round'
  context.lineWidth = 6
  context.strokeStyle = '#ffffff'
  context.stroke(shape)
  context.fillStyle = color
  context.fill(shape)
  return context.getImageData(0, 0, size, size)
}

function windFeatures(grid: WeatherGrid, timeIndex: number): GeoJSON.FeatureCollection {
  const start = timeIndex * grid.cells
  const features: GeoJSON.Feature[] = []
  for (let cell = 0; cell < grid.cells; cell++) {
    const speed = grid.values.wind_speed_10m[start + cell]
    const direction = grid.values.wind_direction_10m[start + cell]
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

/** Draws the weather layers of one MapLibre map: coloured fields and wind arrows. */
export class WeatherLayers {
  private readonly canvases = new Map<LayerId, HTMLCanvasElement>()

  constructor(private readonly map: MapLibreMap) {
    ARROWS.forEach(([minSpeed, color]) => map.addImage(`wind-${minSpeed}`, drawArrow(color)))
    const [first, ...others] = ARROWS
    map.addSource(WIND_LAYER, { type: 'geojson', data: EMPTY_FEATURES })
    map.addLayer(
      {
        id: WIND_LAYER,
        type: 'symbol',
        source: WIND_LAYER,
        layout: {
          'icon-image': [
            'step',
            ['get', 'speed'],
            `wind-${first[0]}`,
            ...others.flatMap(([minSpeed]) => [minSpeed, `wind-${minSpeed}`]),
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

  /** Redraws the visible fields. Called when the grid, the hour or the set of visible layers changes. */
  drawData(grid: WeatherGrid, timeIndex: number, visible: ReadonlySet<LayerId>) {
    const corners: Corners = [
      [grid.west, grid.north],
      [grid.east, grid.north],
      [grid.east, grid.south],
      [grid.west, grid.south],
    ]
    for (const id of RASTER_LAYER_IDS) {
      if (!visible.has(id)) continue
      const canvas = this.canvases.get(id) ?? document.createElement('canvas')
      this.canvases.set(id, canvas)
      drawField(LAYERS[id], grid, timeIndex, canvas)

      const layerId = layerIdOf(id)
      if (!this.map.getSource(layerId)) {
        this.map.addSource(layerId, { type: 'image', coordinates: corners })
        this.map.addLayer(
          { id: layerId, type: 'raster', source: layerId, paint: { 'raster-fade-duration': 0 } },
          WIND_LAYER,
        )
      }
      this.map.getSource<ImageSource>(layerId)?.updateImage({ image: canvas, coordinates: corners })
    }
    this.map
      .getSource<GeoJSONSource>(WIND_LAYER)
      ?.setData(visible.has('wind') ? windFeatures(grid, timeIndex) : EMPTY_FEATURES)
  }

  /** Visibility, opacity and stacking order: no data is redrawn. */
  applyStack(layers: LayerState[]) {
    // From the bottom to the top, each layer is placed just under the outline.
    for (const { id, visible, opacity } of layers.toReversed()) {
      const layerId = layerIdOf(id)
      if (!this.map.getLayer(layerId)) continue
      this.map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none')
      this.map.setPaintProperty(layerId, id === 'wind' ? 'icon-opacity' : 'raster-opacity', opacity)
      this.map.moveLayer(layerId, OUTLINE_LAYER)
    }
  }
}

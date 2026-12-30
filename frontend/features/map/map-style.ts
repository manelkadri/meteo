import type { StyleSpecification } from 'maplibre-gl'
import { BASEMAPS, type BasemapId } from '@/frontend/domain/basemaps'
import { BASEMAP_TILES } from '@/frontend/domain/tiles'

export const EMPTY_FEATURES: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

export const BASEMAP_IDS = BASEMAPS.map(({ id }) => id)
export const basemapLayer = (id: BasemapId) => `basemap-${id}`

/** Ids of the fixed layers. Weather layers are inserted between the hillshade and the outline. */
export const HILLSHADE_LAYER = 'hillshade'
export const OUTLINE_LAYER = 'outline'
export const TERRAIN_SOURCE = 'terrain'

const TERRAIN_TILES = 'https://tiles.mapterhorn.com/tilejson.json'
const HAZE = '#e6edf2'

export function createMapStyle(basemap: BasemapId): StyleSpecification {
  return {
    version: 8,
    // Seen when the relief is tilted. The haze hides the far ground, which has no weather on it.
    sky: {
      'sky-color': '#a9cbe6',
      'horizon-color': HAZE,
      'fog-color': HAZE,
      'sky-horizon-blend': 0.7,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.4,
    },
    sources: {
      ...Object.fromEntries(
        BASEMAP_IDS.map((id) => {
          const { url, maxZoom } = BASEMAP_TILES[id]
          return [id, { type: 'raster' as const, tiles: [url], tileSize: 256, maxzoom: maxZoom }]
        }),
      ),
      // MapLibre advises two sources: the terrain mesh and the hillshade do not load the same tiles.
      [TERRAIN_SOURCE]: { type: 'raster-dem', url: TERRAIN_TILES, tileSize: 512 },
      hillshade: { type: 'raster-dem', url: TERRAIN_TILES, tileSize: 512 },
      outline: { type: 'geojson', data: '/geo/france-metropolitaine.geojson' },
    },
    layers: [
      ...BASEMAP_IDS.map((id) => ({
        id: basemapLayer(id),
        type: 'raster' as const,
        source: id,
        layout: { visibility: id === basemap ? ('visible' as const) : ('none' as const) },
      })),
      {
        id: HILLSHADE_LAYER,
        type: 'hillshade',
        source: 'hillshade',
        layout: { visibility: 'none' },
        paint: { 'hillshade-shadow-color': '#3a4450', 'hillshade-highlight-color': '#ffffff' },
      },
      {
        id: OUTLINE_LAYER,
        type: 'line',
        source: 'outline',
        paint: { 'line-color': '#1d1d1f', 'line-width': 1, 'line-opacity': 0.5 },
      },
    ],
  }
}

import type { Map as MapLibreMap, RasterLayerSpecification, SkySpecification, StyleSpecification } from 'maplibre-gl'
import { BASEMAPS, DARK_DRAWING, type BasemapId } from '@/frontend/domain/basemaps'
import { BASEMAP_TILES } from '@/frontend/domain/tiles'
import type { LanguageId } from '@/shared/language'
import type { Theme } from '@/shared/theme'
import { GLYPHS, NAMED_GROUND, NAMED_GROUND_SOURCE, namedGroundLayers } from './named-ground'

export const EMPTY_FEATURES: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

/** Basemaps that come as images. OpenStreetMap is drawn by the browser, in many layers. */
const IMAGES = BASEMAPS.filter(({ id }) => id !== 'osm')
const imageLayer = (id: BasemapId) => `basemap-${id}`

/** Ids of the fixed layers. Weather layers are inserted between the hillshade and the outline. */
export const HILLSHADE_LAYER = 'hillshade'
export const OUTLINE_LAYER = 'outline'
export const TERRAIN_SOURCE = 'terrain'

const TERRAIN_TILES = 'https://tiles.mapterhorn.com/tilejson.json'

/** Seen when the relief is tilted. The haze hides the far ground, which has no weather on it. */
function skyIn(theme: Theme): SkySpecification {
  const [sky, haze] = theme === 'dark' ? ['#4a5563', '#33373d'] : ['#a9cbe6', '#e6edf2']
  return {
    'sky-color': sky,
    'horizon-color': haze,
    'fog-color': haze,
    'sky-horizon-blend': 0.7,
    'horizon-fog-blend': 0.6,
    'fog-ground-blend': 0.4,
  }
}

/** A lowest brightness above the highest one turns the image over. Half a turn of the hues gives them back. */
function drawingIn(theme: Theme): RasterLayerSpecification['paint'] {
  const dark = theme === 'dark'
  return {
    'raster-brightness-min': dark ? DARK_DRAWING.black : 0,
    'raster-brightness-max': dark ? DARK_DRAWING.white : 1,
    'raster-hue-rotate': dark ? 180 : 0,
    'raster-saturation': dark ? DARK_DRAWING.colour - 1 : 0,
  }
}

const hillshadeIn = (theme: Theme) =>
  theme === 'dark'
    ? { 'hillshade-shadow-color': '#0c0d10', 'hillshade-highlight-color': '#8a919b' }
    : { 'hillshade-shadow-color': '#3a4450', 'hillshade-highlight-color': '#ffffff' }

const outlineIn = (theme: Theme) => ({ 'line-color': theme === 'dark' ? '#f0f0f3' : '#1d1d1f' })

const visibleIf = (visible: boolean) => (visible ? ('visible' as const) : ('none' as const))

export function showBasemap(map: MapLibreMap, shown: BasemapId) {
  for (const { id } of IMAGES) map.setLayoutProperty(imageLayer(id), 'visibility', visibleIf(id === shown))
  for (const { id } of namedGroundLayers('light', 'fr')) map.setLayoutProperty(id, 'visibility', visibleIf(shown === 'osm'))
}

/** Writes the names of the places in a language, without drawing the map again. */
export function applyLanguage(map: MapLibreMap, language: LanguageId) {
  for (const layer of namedGroundLayers('light', language)) {
    if (layer.type === 'symbol') map.setLayoutProperty(layer.id, 'text-field', layer.layout?.['text-field'])
  }
}

/** Changes the colours of the ground. The weather is redrawn on its own. */
export function applyTheme(map: MapLibreMap, theme: Theme) {
  const paints = [
    ...IMAGES.filter(({ drawn }) => drawn).map(({ id }) => [imageLayer(id), drawingIn(theme)] as const),
    ...namedGroundLayers(theme, 'fr').map(({ id, paint }) => [id, paint] as const),
    [HILLSHADE_LAYER, hillshadeIn(theme)] as const,
    [OUTLINE_LAYER, outlineIn(theme)] as const,
  ]
  for (const [layer, paint] of paints) {
    for (const [property, value] of Object.entries(paint ?? {})) map.setPaintProperty(layer, property as never, value as never)
  }
  map.setSky(skyIn(theme))
}

export function createMapStyle(basemap: BasemapId, theme: Theme, language: LanguageId): StyleSpecification {
  const named = namedGroundLayers(theme, language).map((layer) => ({
    ...layer,
    layout: { ...layer.layout, visibility: visibleIf(basemap === 'osm') } as never,
  }))
  return {
    version: 8,
    glyphs: GLYPHS,
    sky: skyIn(theme),
    sources: {
      ...Object.fromEntries(
        IMAGES.map(({ id }) => {
          const { url, maxZoom } = BASEMAP_TILES[id]
          return [id, { type: 'raster' as const, tiles: [url], tileSize: 256, maxzoom: maxZoom }]
        }),
      ),
      [NAMED_GROUND]: NAMED_GROUND_SOURCE,
      // MapLibre advises two sources: the terrain mesh and the hillshade do not load the same tiles.
      [TERRAIN_SOURCE]: { type: 'raster-dem', url: TERRAIN_TILES, tileSize: 512 },
      hillshade: { type: 'raster-dem', url: TERRAIN_TILES, tileSize: 512 },
      outline: { type: 'geojson', data: '/geo/france-metropolitaine.geojson' },
    },
    layers: [
      ...named.filter(({ type }) => type !== 'symbol'),
      ...IMAGES.map(({ id, drawn }) => ({
        id: imageLayer(id),
        type: 'raster' as const,
        source: id,
        layout: { visibility: visibleIf(id === basemap) },
        paint: drawn ? drawingIn(theme) : {},
      })),
      {
        id: HILLSHADE_LAYER,
        type: 'hillshade',
        source: 'hillshade',
        layout: { visibility: 'none' },
        paint: hillshadeIn(theme),
      },
      {
        id: OUTLINE_LAYER,
        type: 'line',
        source: 'outline',
        paint: { ...outlineIn(theme), 'line-width': 1, 'line-opacity': 0.5 },
      },
      // Above the weather, which would make them pale.
      ...named.filter(({ type }) => type === 'symbol'),
    ],
  }
}

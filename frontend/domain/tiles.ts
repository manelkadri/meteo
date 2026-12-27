import type { ModelChoice } from '@/shared/forecast'
import type { BasemapId } from './basemaps'
import { modelText } from './models'

/**
 * Attribution required by the licences of the data and of the maps, on screen and in exported images. `observedAt`:
 * instant of the images of the satellite, when some are shown.
 */
export function mapCredits(model: ModelChoice, observedAt?: number): string {
  const satellite = observedAt
    ? `, données Meteosat EUMETSAT modifiées ${new Date(observedAt).getUTCFullYear()} (CC BY 4.0)`
    : ''
  return `Données Open-Meteo, ${modelText(model).source} (CC BY 4.0)${satellite}, © IGN, © OpenStreetMap, © Mapterhorn`
}

/** Map tiles used by both engines (MapLibre in 2D and relief, Cesium for the globe). */

/** Heights written in the colours of the image (Terrarium encoding), 512 pixels a side. */
export const TERRAIN_TILES = 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'

const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

const IGN_LAYERS = {
  plan: { layer: 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', format: 'image/png' },
  ortho: { layer: 'ORTHOIMAGERY.ORTHOPHOTOS', format: 'image/jpeg' },
} as const

function ignTiles(name: keyof typeof IGN_LAYERS): string {
  const { layer, format } = IGN_LAYERS[name]
  return `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`
}

export const BASEMAP_TILES: Record<BasemapId, { url: string; maxZoom: number }> = {
  'plan-ign': { url: ignTiles('plan'), maxZoom: 18 },
  osm: { url: OSM_TILES, maxZoom: 19 },
  ortho: { url: ignTiles('ortho'), maxZoom: 19 },
}

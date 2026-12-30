import type { Map as MapLibreMap } from 'maplibre-gl'
import type { BBox } from '@/shared/grid'

/** Distance kept around the centre, in times the longest side of the map. It covers the relief at its usual tilt. */
const REACH = 1.5
/** Zoom levels of MapLibre refer to tiles of 512 px. */
const TILE_PX = 512

/**
 * Area to cover with weather. Towards the horizon, the map shows half of Europe in a few pixels: that far, nothing can
 * be read, and the forecast would lose its detail near the camera.
 */
export function seenArea(map: MapLibreMap): BBox {
  const bounds = map.getBounds()
  const { lng, lat } = map.getCenter()
  const { clientWidth, clientHeight } = map.getContainer()
  const reachLng = (REACH * Math.max(clientWidth, clientHeight) * 360) / (TILE_PX * 2 ** map.getZoom())
  const reachLat = reachLng * Math.cos((lat * Math.PI) / 180)
  return {
    west: Math.max(bounds.getWest(), lng - reachLng),
    south: Math.max(bounds.getSouth(), lat - reachLat),
    east: Math.min(bounds.getEast(), lng + reachLng),
    north: Math.min(bounds.getNorth(), lat + reachLat),
  }
}

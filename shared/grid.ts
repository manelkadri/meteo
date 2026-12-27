/**
 * Geometry of the weather grid. Shared because the interface decides which zone it needs
 * and the API checks that the request stays within the same limits.
 */

export type ZoomBand = 'national' | 'regional' | 'local'

export interface BBox {
  west: number
  south: number
  east: number
  north: number
}

/** What the API needs to know: the zone and how finely to sample it. */
export interface GridArea {
  bounds: BBox
  cols: number
  rows: number
  /** IANA time zone of the hourly labels. */
  timeZone: string
}

export interface GridRequest extends GridArea {
  band: ZoomBand
}

export const DEFAULT_TIME_ZONE = 'Europe/Paris'
export const MAX_GRID_CELLS = 340
export const MIN_GRID_SIDE = 6
export const MAX_GRID_COLS = 26
export const MAX_GRID_ROWS = 22

/**
 * Sampling grids for visual interpolation, not a claim about the native model resolution
 * (AROME France is 1.5 to 2.5 km). `snapDeg` aligns the edges on a lattice so that two
 * neighbouring views share the same cache entry.
 */
const BAND_CONFIG: Record<ZoomBand, { targetCells: number; minSpacingDeg: number; snapDeg: number }> = {
  national: { targetCells: 170, minSpacingDeg: 0.85, snapDeg: 0.5 },
  regional: { targetCells: 150, minSpacingDeg: 0.16, snapDeg: 0.1 },
  local: { targetCells: 130, minSpacingDeg: 0.07, snapDeg: 0.02 },
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function snapDown(value: number, step: number): number {
  return Number((Math.floor(value / step) * step).toFixed(3))
}

function snapUp(value: number, step: number): number {
  return Number((Math.ceil(value / step) * step).toFixed(3))
}

export function bandForZoom(zoom: number): ZoomBand {
  if (zoom < 6.2) return 'national'
  if (zoom < 8.6) return 'regional'
  return 'local'
}

export function computeGridRequest(view: BBox, zoom: number, timeZone: string): GridRequest {
  const band = bandForZoom(zoom)
  const { targetCells, minSpacingDeg, snapDeg } = BAND_CONFIG[band]
  const padLon = Math.max((view.east - view.west) * 0.16, 0.12)
  const padLat = Math.max((view.north - view.south) * 0.16, 0.1)

  const bounds: BBox = {
    west: clamp(snapDown(view.west - padLon, snapDeg), -180, 180),
    east: clamp(snapUp(view.east + padLon, snapDeg), -180, 180),
    south: clamp(snapDown(view.south - padLat, snapDeg), -84, 84),
    north: clamp(snapUp(view.north + padLat, snapDeg), -84, 84),
  }
  const width = Math.max(bounds.east - bounds.west, 0.05)
  const height = Math.max(bounds.north - bounds.south, 0.05)
  const midLatRad = (((bounds.south + bounds.north) / 2) * Math.PI) / 180
  const aspect = (width * Math.cos(midLatRad)) / height

  const idealCols = Math.round(Math.sqrt(targetCells * aspect))
  let cols = clamp(idealCols, MIN_GRID_SIDE, MAX_GRID_COLS)
  let rows = clamp(Math.round(targetCells / Math.max(idealCols, 1)), MIN_GRID_SIDE, MAX_GRID_ROWS)
  cols = Math.max(MIN_GRID_SIDE, Math.min(cols, Math.floor(width / minSpacingDeg) + 1))
  rows = Math.max(MIN_GRID_SIDE, Math.min(rows, Math.floor(height / minSpacingDeg) + 1))
  while (cols * rows > MAX_GRID_CELLS) {
    if (cols >= rows) cols--
    else rows--
  }

  return { band, bounds, cols, rows, timeZone }
}

/** True when the grid still covers the displayed view at the same resolution band. */
export function gridCoversView(request: GridRequest, view: BBox, zoom: number, timeZone: string): boolean {
  if (request.timeZone !== timeZone || request.band !== bandForZoom(zoom)) return false
  const { west, east, south, north } = request.bounds
  const marginLon = (east - west) * 0.015
  const marginLat = (north - south) * 0.015
  return (
    view.west >= west + marginLon &&
    view.east <= east - marginLon &&
    view.south >= south + marginLat &&
    view.north <= north - marginLat
  )
}

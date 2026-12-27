/**
 * Geometry of the weather grid. Every grid is cut out of one fixed lattice, so that two zones
 * that overlap share their points: the server only asks the source for those it does not have.
 * Shared because the interface chooses the zone and the API checks it.
 */

export interface BBox {
  west: number
  south: number
  east: number
  north: number
}

export interface GridArea {
  /** Edges of the zone, always on the lattice. */
  bounds: BBox
  /** Fineness of the lattice, from 0 to `MAX_LEVEL`. */
  level: number
  /** IANA time zone of the hourly labels. */
  timeZone: string
}

export const DEFAULT_TIME_ZONE = 'Europe/Paris'

/**
 * Each level halves the step, so the points of a level belong to all the finer ones. The steps
 * divide 180 and 84 exactly, and are exact in binary: a position never depends on rounding.
 */
const COARSEST_STEP = { lng: 18, lat: 12 }
const MAX_LNG = 180
const MAX_LAT = 84
/** About 5 km. Finer would only suggest a precision that the models (1.5 to 2.5 km) do not have here. */
export const MAX_LEVEL = 8

/** The source counts one call per point: this is the most a new view can cost. */
const TARGET_CELLS = 220
/** The whole world at level 0. */
const MAX_CELLS = 315
/** Kept around the view, to hide the faded edges and to allow small moves. */
const PADDING = 0.12

export function gridStep(level: number): { lng: number; lat: number } {
  return { lng: COARSEST_STEP.lng / 2 ** level, lat: COARSEST_STEP.lat / 2 ** level }
}

export function gridSize({ bounds, level }: Pick<GridArea, 'bounds' | 'level'>): { cols: number; rows: number } {
  const step = gridStep(level)
  return {
    cols: (bounds.east - bounds.west) / step.lng + 1,
    rows: (bounds.north - bounds.south) / step.lat + 1,
  }
}

/** Widens a span to the lattice. It always keeps at least one step, even at the edge of the world. */
function snap(from: number, to: number, step: number, limit: number): [number, number] {
  const padding = (to - from) * PADDING
  const low = Math.floor((from - padding) / step) * step
  const high = Math.ceil((to + padding) / step) * step
  return [
    Math.max(-limit, Math.min(limit - step, low)),
    Math.max(-limit + step, Math.min(limit, high)),
  ]
}

function cutLattice(view: BBox, level: number): BBox {
  const step = gridStep(level)
  const [west, east] = snap(view.west, view.east, step.lng, MAX_LNG)
  const [south, north] = snap(view.south, view.north, step.lat, MAX_LAT)
  return { west, south, east, north }
}

/** Finest grid that covers the view within the budget. */
export function computeGridArea(view: BBox, timeZone: string): GridArea {
  for (let level = MAX_LEVEL; ; level--) {
    const bounds = cutLattice(view, level)
    const { cols, rows } = gridSize({ bounds, level })
    if (level === 0 || cols * rows <= TARGET_CELLS) return { bounds, level, timeZone }
  }
}

/** True when the grid still covers the view and is at most one level too coarse for it. */
export function gridCoversView({ bounds, level }: GridArea, view: BBox): boolean {
  const { west, east, south, north } = bounds
  const marginLng = (east - west) * 0.015
  const marginLat = (north - south) * 0.015
  return (
    view.west >= west + marginLng &&
    view.east <= east - marginLng &&
    view.south >= south + marginLat &&
    view.north <= north - marginLat &&
    level >= computeGridArea(view, DEFAULT_TIME_ZONE).level - 1
  )
}

export function isValidArea(area: GridArea): boolean {
  const { bounds, level } = area
  const step = gridStep(level)
  const { cols, rows } = gridSize(area)
  return (
    Number.isInteger(bounds.west / step.lng) &&
    Number.isInteger(bounds.south / step.lat) &&
    Number.isInteger(cols) &&
    Number.isInteger(rows) &&
    cols >= 2 &&
    rows >= 2 &&
    cols * rows <= MAX_CELLS
  )
}

import { GRID_GROUPS, type GridForecast, type GridGroup, type GridVariable, type PackedValues } from '@/shared/forecast'
import type { BBox } from '@/shared/grid'
import type { WindHeight } from './layers'

/** Displayed area, whichever engine draws it. */
export interface MapView {
  bounds: BBox
  zoom: number
  center: { lng: number; lat: number }
  /** Angles of the camera, in degrees. Each engine counts them its own way. */
  pitch: number
  bearing: number
  /** Distance to the centre in metres, on the globe. */
  range?: number
  /** Height of the relief at the centre, as the globe draws it. */
  height?: number
}

export const FRANCE_BOUNDS: [[number, number], [number, number]] = [
  [-5.4, 41.1],
  [9.9, 51.3],
]
export const FRANCE_CENTER = { lng: 2.25, lat: 46.6 }

/** The flat map and the globe stop there: further away, a few points of forecast would stand for a whole country. */
export const MIN_ZOOM = 4.2
/** Zoom at which the globe shows the whole country. */
export const FRANCE_ZOOM = 5

/** Forecast grid in the form the renderers need: typed arrays, NaN where the source has no value. */
export interface WeatherGrid extends BBox {
  cols: number
  rows: number
  cells: number
  timeZone: string
  times: string[]
  fetchedAt: number
  /** Flat arrays indexed as `time * cells + cell`, cells ordered north to south, west to east. */
  values: Partial<Record<GridVariable, Float32Array>>
}

/** Grids of the displayed zone. Those a visible layer needs, once they have arrived. */
export type WeatherGrids = Record<GridGroup, WeatherGrid | null>

function unpackValues({ digits, steps }: PackedValues, cells: number): Float32Array {
  const scale = 10 ** digits
  const last = new Float64Array(cells)
  return Float32Array.from(steps, (step, index) => (step === null ? NaN : (last[index % cells] += step) / scale))
}

export function toWeatherGrid(forecast: GridForecast): WeatherGrid {
  const { bounds, cols, rows, timeZone, times, fetchedAt } = forecast
  const cells = cols * rows
  const values = Object.fromEntries(
    Object.entries(forecast.values).map(([name, packed]) => [name, unpackValues(packed, cells)]),
  )
  return { ...bounds, cols, rows, cells, timeZone, times, fetchedAt, values }
}

/** Group of the grid that holds a variable. */
export function groupOf(variable: GridVariable): GridGroup {
  const groups = Object.keys(GRID_GROUPS) as GridGroup[]
  return groups.find((group) => (GRID_GROUPS[group] as readonly GridVariable[]).includes(variable))!
}

/** From this number of cells, the points are twice as close as the eye needs: the symbols only use one in two. */
const DENSE_CELLS = 220

/**
 * Cells from one symbol to the next, on both axes. Closer points make the values more exact: they must not make the
 * symbols smaller, nor hide the map under them.
 */
export const symbolStep = ({ cells }: Pick<WeatherGrid, 'cells'>) => (cells > DENSE_CELLS ? 2 : 1)

/** Values of one variable at one hour, ready to be drawn. Null when the grid or the hour is missing. */
export interface FieldAtHour {
  grid: WeatherGrid
  /** Undefined when the model does not give the variable. */
  field: Float32Array | undefined
  timeIndex: number
}

/** The grids arrive one after the other: the hour is looked up in the one that holds the variable. */
export function fieldAt(grids: WeatherGrids, variable: GridVariable, time: string | null): FieldAtHour | null {
  const grid = grids[groupOf(variable)]
  const timeIndex = time === null ? -1 : (grid?.times.indexOf(time) ?? -1)
  return grid && timeIndex >= 0 ? { grid, field: grid.values[variable], timeIndex } : null
}

export function cellPosition(grid: WeatherGrid, cell: number): [lng: number, lat: number] {
  const row = Math.floor(cell / grid.cols)
  const col = cell - row * grid.cols
  return [
    grid.west + ((grid.east - grid.west) * col) / (grid.cols - 1),
    grid.north + ((grid.south - grid.north) * row) / (grid.rows - 1),
  ]
}

/** Bilinear sample of a field at any coordinate. NaN outside the grid or next to a missing value. */
export function sampleField(grid: WeatherGrid, field: Float32Array, timeIndex: number, lng: number, lat: number): number {
  const { cols, rows } = grid
  const u = ((lng - grid.west) / (grid.east - grid.west)) * (cols - 1)
  const v = ((grid.north - lat) / (grid.north - grid.south)) * (rows - 1)
  if (!(u >= 0 && v >= 0 && u <= cols - 1 && v <= rows - 1)) return Number.NaN
  const col = Math.min(cols - 2, Math.floor(u))
  const row = Math.min(rows - 2, Math.floor(v))
  const start = timeIndex * grid.cells + row * cols + col
  const fx = u - col
  const top = field[start] + (field[start + 1] - field[start]) * fx
  const bottom = field[start + cols] + (field[start + cols + 1] - field[start + cols]) * fx
  return top + (bottom - top) * (v - row)
}

/** False beyond the last hour of the model. */
export const hasValues = (field: FieldAtHour) => valuesOf(field).length > 0

/** Values of one hour, without the missing ones. */
export function valuesOf({ grid, field, timeIndex }: FieldAtHour): Float32Array {
  const start = timeIndex * grid.cells
  return field?.subarray(start, start + grid.cells).filter((value) => !Number.isNaN(value)) ?? new Float32Array()
}

/** Mean of a variable over the whole grid at one hour, or null without data. */
export function meanOverGrid(field: FieldAtHour): number | null {
  const values = valuesOf(field)
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

/** Wind as components towards east and north (km/h). Unlike a direction, they can be interpolated. */
export interface WindField {
  grid: WeatherGrid
  speed: Float32Array
  direction: Float32Array
  east: Float32Array
  north: Float32Array
}

/** Wind at one height, or null while its grid is on its way. */
export function windAt(grids: Partial<WeatherGrids>, height: WindHeight): WindField | null {
  const speedName = `wind_speed_${height}` as const
  const grid = grids[groupOf(speedName)]
  const speed = grid?.values[speedName]
  const direction = grid?.values[`wind_direction_${height}`]
  return grid && speed && direction ? toWindField(grid, speed, direction) : null
}

function toWindField(grid: WeatherGrid, speed: Float32Array, direction: Float32Array): WindField {
  const east = new Float32Array(speed.length)
  const north = new Float32Array(speed.length)
  for (let i = 0; i < speed.length; i++) {
    // The direction is where the wind comes from: it blows the opposite way.
    const radians = (direction[i] * Math.PI) / 180
    east[i] = -speed[i] * Math.sin(radians)
    north[i] = -speed[i] * Math.cos(radians)
  }
  return { grid, speed, direction, east, north }
}

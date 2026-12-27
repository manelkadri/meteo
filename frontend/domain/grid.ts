import type { GridForecast, GridVariable } from '@/shared/forecast'
import type { BBox } from '@/shared/grid'

/** Displayed area, whichever engine draws it. */
export interface MapView {
  bounds: BBox
  zoom: number
  center: { lng: number; lat: number }
}

export const FRANCE_BOUNDS: [[number, number], [number, number]] = [
  [-5.4, 41.1],
  [9.9, 51.3],
]
export const FRANCE_CENTER = { lng: 2.25, lat: 46.6 }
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
  values: Record<GridVariable, Float32Array>
  /** Wind as components towards east and north (km/h). Unlike a direction, they can be interpolated. */
  windEast: Float32Array
  windNorth: Float32Array
}

export function toWeatherGrid(forecast: GridForecast): WeatherGrid {
  const { bounds, cols, rows, timeZone, times, fetchedAt } = forecast
  const values = Object.fromEntries(
    Object.entries(forecast.values).map(([name, series]) => [
      name,
      Float32Array.from(series, (value) => value ?? Number.NaN),
    ]),
  ) as Record<GridVariable, Float32Array>

  const speed = values.wind_speed_10m
  const direction = values.wind_direction_10m
  const windEast = new Float32Array(speed.length)
  const windNorth = new Float32Array(speed.length)
  for (let i = 0; i < speed.length; i++) {
    // The direction is where the wind comes from: it blows the opposite way.
    const radians = (direction[i] * Math.PI) / 180
    windEast[i] = -speed[i] * Math.sin(radians)
    windNorth[i] = -speed[i] * Math.cos(radians)
  }
  return { ...bounds, cols, rows, cells: cols * rows, timeZone, times, fetchedAt, values, windEast, windNorth }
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

/** Mean of a variable over the whole grid at one hour, or null without data. */
export function meanOverGrid(grid: WeatherGrid, variable: GridVariable, timeIndex: number): number | null {
  const start = timeIndex * grid.cells
  let sum = 0
  let count = 0
  for (const value of grid.values[variable].subarray(start, start + grid.cells)) {
    if (Number.isNaN(value)) continue
    sum += value
    count++
  }
  return count ? sum / count : null
}

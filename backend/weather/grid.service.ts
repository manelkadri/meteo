import 'server-only'
import { ApiError } from '@/shared/errors'
import { FORECAST_DAYS, GRID_VARIABLES, type GridForecast, type GridVariable, type HourlySeries } from '@/shared/forecast'
import { gridSize, gridStep, type GridArea } from '@/shared/grid'
import { MemoryCache } from '../cache/memory-cache'
import { HOUR_MS, localHours } from './local-hours'
import { FORECAST_TTL_MS, STALE_FORECAST_MS, callOpenMeteo, toSeries, type RawLocation } from './open-meteo'

/** Forecast of one point of the lattice, in universal time: it serves every zone and every time zone. */
interface PointSeries {
  /** Instant of the first hour. */
  start: number
  values: Record<GridVariable, HourlySeries>
  fetchedAt: number
}

/** About 60 MB when full. */
const MAX_POINTS = 5000

const points = new MemoryCache<PointSeries>(FORECAST_TTL_MS, MAX_POINTS, STALE_FORECAST_MS)

/** One upstream request for all the points. Keys are "latitude,longitude". */
async function loadPoints(keys: string[]): Promise<PointSeries[]> {
  const positions = keys.map((key) => key.split(',').map(Number))
  const raw = await callOpenMeteo<RawLocation | RawLocation[]>(
    'forecast',
    {
      latitude: positions.map(([lat]) => Number(lat.toFixed(4))).join(','),
      longitude: positions.map(([, lng]) => Number(lng.toFixed(4))).join(','),
      hourly: GRID_VARIABLES.join(','),
      timeformat: 'unixtime',
      // The day before and two more days: enough for any time zone, and for a forecast kept overnight.
      past_days: 1,
      forecast_days: FORECAST_DAYS + 2,
      wind_speed_unit: 'kmh',
    },
    25_000,
  )
  // A single point is answered without an array.
  const locations = Array.isArray(raw) ? raw : [raw]
  if (locations.length !== keys.length) throw new ApiError('parse', 'Grille météo incomplète.')

  const fetchedAt = Date.now()
  return locations.map(({ hourly }) => {
    const start = Number(hourly.time?.[0]) * 1000
    if (!Number.isFinite(start)) throw new ApiError('parse', 'Aucune échéance renvoyée par la source.')
    const values = Object.fromEntries(GRID_VARIABLES.map((name) => [name, toSeries(hourly[name])]))
    return { start, values: values as PointSeries['values'], fetchedAt }
  })
}

/** Forecast over a zone, from midnight in the time zone asked. Only the unknown points are requested. */
export async function getGridForecast(area: GridArea): Promise<GridForecast> {
  const { bounds, level, timeZone } = area
  const { cols, rows } = gridSize(area)
  const step = gridStep(level)
  const keys = Array.from({ length: cols * rows }, (_, cell) => {
    const row = Math.floor(cell / cols)
    return `${bounds.north - row * step.lat},${bounds.west + (cell % cols) * step.lng}`
  })
  const cells = await points.getMany(keys, loadPoints)

  const { instants, labels } = localHours(timeZone, FORECAST_DAYS * 24)
  const values = Object.fromEntries(
    GRID_VARIABLES.map((name) => [
      name,
      instants.flatMap((instant) =>
        cells.map((point) => point.values[name][Math.floor((instant - point.start) / HOUR_MS)] ?? null),
      ),
    ]),
  ) as GridForecast['values']
  if (values.temperature_2m.every((value) => value === null)) {
    throw new ApiError('unavailable', 'Aucune donnée météo disponible pour cette zone.')
  }

  const fetchedAt = Math.min(...cells.map((point) => point.fetchedAt))
  return { bounds, cols, rows, timeZone, times: labels, values, fetchedAt }
}

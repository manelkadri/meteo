import 'server-only'
import { ApiError } from '@/shared/errors'
import {
  FORECAST_DAYS,
  GRID_GROUPS,
  type GridForecast,
  type GridGroup,
  type GridVariable,
  type HourlySeries,
  type ModelChoice,
} from '@/shared/forecast'
import { gridSize, gridStep, type GridArea } from '@/shared/grid'
import { POLLENS, pollenLevel } from '@/shared/pollen'
import { MemoryCache } from '../cache/memory-cache'
import { HOUR_MS, localHours } from './local-hours'
import { FORECAST_TTL_MS, STALE_FORECAST_MS, callOpenMeteo, modelParam, pickSeries, type RawLocation } from './open-meteo'

/** Forecast of one point of the lattice, in universal time: it serves every zone and every time zone. */
interface PointSeries {
  /** Instant of the first hour. */
  start: number
  /** NaN where the source has no value. */
  values: Partial<Record<GridVariable, Float32Array>>
  fetchedAt: number
}

/** About 60 MB when full. */
const MAX_POINTS = 5000

const points = new MemoryCache<PointSeries>(FORECAST_TTL_MS, MAX_POINTS, STALE_FORECAST_MS)

interface Source {
  group: GridGroup
  model: ModelChoice
}

const POLLEN_KEYS = POLLENS.map(({ key }) => key)

/** The day before, enough for any time zone, and the days of the forecast. */
const period = (days: number) => ({ timeformat: 'unixtime', past_days: 1, forecast_days: days })

function callSource({ group, model }: Source, places: { latitude: string; longitude: string }) {
  if (group === 'environment') {
    const hourly = ['european_aqi', 'uv_index', ...POLLEN_KEYS].join(',')
    // Seven days is the most that this service accepts. It knows the first four or five.
    return callOpenMeteo<RawLocation | RawLocation[]>('air', { ...places, hourly, ...period(7) }, 25_000)
  }
  return callOpenMeteo<RawLocation | RawLocation[]>(
    'forecast',
    {
      ...places,
      hourly: GRID_GROUPS[group].join(','),
      ...modelParam(model),
      // Two more days: a forecast can be kept overnight.
      ...period(FORECAST_DAYS + 2),
      wind_speed_unit: 'kmh',
    },
    25_000,
  )
}

function readSeries(hourly: RawLocation['hourly'], name: GridVariable): Float32Array {
  if (name === 'pollen_level') {
    const pollens = pickSeries(hourly, POLLEN_KEYS)
    return Float32Array.from(hourly.time ?? [], (_, index) => pollenLevel(pollens, index) ?? NaN)
  }
  return Float32Array.from(hourly[name] ?? [], (value) => (value === null ? NaN : Number(value)))
}

/** One upstream request for all the points. */
async function loadPoints(source: Source, positions: [lat: number, lng: number][]): Promise<PointSeries[]> {
  const raw = await callSource(source, {
    latitude: positions.map(([lat]) => Number(lat.toFixed(4))).join(','),
    longitude: positions.map(([, lng]) => Number(lng.toFixed(4))).join(','),
  })
  // A single point is answered without an array.
  const locations = Array.isArray(raw) ? raw : [raw]
  if (locations.length !== positions.length) throw new ApiError('parse', 'Grille météo incomplète.')

  const fetchedAt = Date.now()
  return locations.map(({ hourly }) => {
    const start = Number(hourly.time?.[0]) * 1000
    if (!Number.isFinite(start)) throw new ApiError('parse', 'Aucune échéance renvoyée par la source.')
    const values = Object.fromEntries(GRID_GROUPS[source.group].map((name) => [name, readSeries(hourly, name)]))
    return { start, values, fetchedAt }
  })
}

/** Forecast over a zone, from midnight in the time zone asked. Only the unknown points are requested. */
export async function getGridForecast(area: GridArea, source: Source): Promise<GridForecast> {
  const { bounds, level, timeZone } = area
  const { cols, rows } = gridSize(area)
  const step = gridStep(level)
  const keys = Array.from({ length: cols * rows }, (_, cell) => {
    const row = Math.floor(cell / cols)
    return `${bounds.north - row * step.lat},${bounds.west + (cell % cols) * step.lng}`
  })
  const prefix = `${source.group},${source.model},`
  const cells = await points.getMany(
    keys.map((key) => prefix + key),
    (missing) =>
      loadPoints(
        source,
        missing.map((key) => key.slice(prefix.length).split(',').map(Number) as [number, number]),
      ),
  )

  const { instants, labels } = localHours(timeZone, FORECAST_DAYS * 24)
  const values: GridForecast['values'] = {}
  for (const name of GRID_GROUPS[source.group]) {
    const series = gather(cells, name, instants)
    if (series) values[name] = series
  }
  if (source.group === 'base' && !values.temperature_2m) {
    throw new ApiError('unavailable', 'Aucune donnée météo disponible pour cette zone.')
  }

  const fetchedAt = Math.min(...cells.map((point) => point.fetchedAt))
  return { bounds, cols, rows, timeZone, times: labels, values, fetchedAt }
}

/** Values of all the cells, hour after hour. Null when there is not a single one. */
function gather(cells: PointSeries[], name: GridVariable, instants: number[]): HourlySeries | null {
  let known = false
  const series = instants.flatMap((instant) =>
    cells.map((point) => {
      const value = point.values[name]?.[Math.floor((instant - point.start) / HOUR_MS)] ?? NaN
      if (Number.isNaN(value)) return null
      known = true
      // The source gives two decimals at most: single precision would add false ones.
      return Math.round(value * 100) / 100
    }),
  )
  return known ? series : null
}

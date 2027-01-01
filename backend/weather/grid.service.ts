import 'server-only'
import { after } from 'next/server'
import { ApiError } from '@/shared/errors'
import {
  AUTO_MODEL,
  FORECAST_DAYS,
  GRID_GROUPS,
  type GridForecast,
  type GridGroup,
  type GridVariable,
  type HourlySeries,
  type ModelChoice,
  type PackedValues,
} from '@/shared/forecast'
import { gridSize, gridStep, thinArea, type GridArea } from '@/shared/grid'
import { POLLENS, pollenLevel } from '@/shared/pollen'
import { MemoryCache } from '../cache/memory-cache'
import { withBackup } from '../http/with-backup'
import { loadFromFiles, type FileSeries } from './file-forecast'
import { apiModelsFor, isFileChoice } from './file-models'
import { HOUR_MS, localHours } from './local-hours'
import { FORECAST_TTL_MS, STALE_FORECAST_MS, callOpenMeteo, mergeModels, pickSeries, type RawLocation } from './open-meteo'

/** Forecast of one point of the lattice, in universal time: it serves every zone and every time zone. */
interface PointSeries extends FileSeries {
  fetchedAt: number
}

/** About 90 MB when full. */
const MAX_POINTS = 10_000

const points = new MemoryCache<PointSeries>(FORECAST_TTL_MS, MAX_POINTS, STALE_FORECAST_MS)

interface Source {
  group: GridGroup
  model: ModelChoice
}

type Position = [lat: number, lng: number]
type Load = (positions: Position[]) => Promise<PointSeries[]>

const POLLEN_KEYS = POLLENS.map(({ key }) => key)

/** The day before, enough for any time zone, and the days of the forecast. */
const period = (days: number) => ({ timeformat: 'unixtime', past_days: 1, forecast_days: days })

/** Models of each variable in the API. Those of the files, so that the figures stay the same when one replaces the other. */
const modelsIn = (model: ModelChoice, spacing: number) => (variable: string) =>
  model === AUTO_MODEL ? apiModelsFor(variable, spacing) : [model]

function callSource({ group, model }: Source, positions: Position[], spacing: number) {
  const places = {
    latitude: positions.map(([lat]) => Number(lat.toFixed(4))).join(','),
    longitude: positions.map(([, lng]) => Number(lng.toFixed(4))).join(','),
  }
  if (group === 'environment') {
    const hourly = ['european_aqi', 'uv_index', ...POLLEN_KEYS].join(',')
    // Seven days is the most that this service accepts. It knows the first four or five.
    return callOpenMeteo<RawLocation | RawLocation[]>('air', { ...places, hourly, ...period(7) }, 25_000)
  }
  const variables = GRID_GROUPS[group]
  const hourly = variables.join(',')
  if (group === 'sea') {
    return callOpenMeteo<RawLocation | RawLocation[]>('marine', { ...places, hourly, ...period(FORECAST_DAYS + 2) }, 25_000)
  }
  return callOpenMeteo<RawLocation | RawLocation[]>(
    'forecast',
    {
      ...places,
      hourly,
      models: [...new Set(variables.flatMap(modelsIn(model, spacing)))].join(','),
      // The plain value of the nearest cell, as in the files.
      elevation: positions.map(() => 'nan').join(','),
      cell_selection: 'nearest',
      // Two more days: a forecast can be kept overnight.
      ...period(FORECAST_DAYS + 2),
      wind_speed_unit: 'kmh',
    },
    25_000,
  )
}

const toFloats = (series: HourlySeries | undefined) => Float32Array.from(series ?? [], (value) => value ?? NaN)

/** One upstream request for all the points. */
async function loadFromApi(source: Source, positions: Position[], spacing: number): Promise<PointSeries[]> {
  const raw = await callSource(source, positions, spacing)
  // A single point is answered without an array.
  const locations = Array.isArray(raw) ? raw : [raw]
  if (locations.length !== positions.length) throw new ApiError('parse', 'Grille météo incomplète.')

  const fetchedAt = Date.now()
  const variables: readonly GridVariable[] = GRID_GROUPS[source.group]
  return locations.map(({ hourly }) => {
    const start = Number(hourly.time?.[0]) * 1000
    if (!Number.isFinite(start)) throw new ApiError('parse', 'Aucune échéance renvoyée par la source.')
    const merged = mergeModels(hourly, variables, modelsIn(source.model, spacing))
    const values: PointSeries['values'] = Object.fromEntries(variables.map((name) => [name, toFloats(merged[name])]))
    if (source.group === 'environment') {
      const pollens = pickSeries(hourly, POLLEN_KEYS)
      values.pollen_level = toFloats((hourly.time ?? []).map((_, index) => pollenLevel(pollens, index)))
    }
    return { start, values, fetchedAt }
  })
}

/** Keys of the points of a zone in the cache. Each one ends with its position. */
function keysOf({ bounds, level }: GridArea, prefix: string): string[] {
  const { cols, rows } = gridSize({ bounds, level })
  const step = gridStep(level)
  return Array.from({ length: cols * rows }, (_, cell) => {
    const row = Math.floor(cell / cols)
    return `${prefix},${bounds.north - row * step.lat},${bounds.west + (cell % cols) * step.lng}`
  })
}

const positionOf = (key: string) => key.split(',').slice(-2).map(Number) as Position

/** Forecast over a zone, from midnight in the time zone asked. Only the unknown points are loaded. */
async function buildGrid(area: GridArea, group: GridGroup, prefix: string, load: Load): Promise<GridForecast> {
  const { bounds, timeZone } = area
  const { cols, rows } = gridSize(area)
  const cells = await points.getMany(keysOf(area, prefix), (missing) => load(missing.map(positionOf)))

  const { instants, labels } = localHours(timeZone, FORECAST_DAYS * 24)
  const values: GridForecast['values'] = {}
  for (const name of GRID_GROUPS[group]) {
    const packed = packValues(cells, name, instants)
    if (packed) values[name] = packed
  }
  if (group === 'base' && !values.temperature_2m) {
    throw new ApiError('unavailable', 'Aucune donnée météo disponible pour cette zone.')
  }

  const fetchedAt = Math.min(...cells.map((point) => point.fetchedAt))
  return { bounds, cols, rows, timeZone, times: labels, values, fetchedAt }
}

/**
 * The API answers at once, but counts its calls: a few dozen views use up a day. The open files have no limit and more
 * points, but take a second or more. So the API shows a zone the first time, the files of the zone are read behind it,
 * and they serve it from then on, with the same models. When one of the two fails, the other one answers.
 */
export async function getGridForecast(area: GridArea, source: Source): Promise<GridForecast> {
  const { group, model } = source
  const fromApi = () => {
    const thin = thinArea(area)
    const spacing = gridStep(thin.level).lng
    return buildGrid(thin, group, `${model},${thin.level},${group}`, (positions) => loadFromApi(source, positions, spacing))
  }
  if (group === 'environment' || !isFileChoice(model)) return fromApi()

  // The distance between the points decides which files are read: a level does not serve another one.
  const prefix = `files,${model},${area.level},${group}`
  const fromFiles = () =>
    buildGrid(area, group, prefix, async (positions) => {
      const variables = GRID_GROUPS[group]
      const series = await loadFromFiles({ variables, choice: model, positions, spacing: gridStep(area.level).lng })
      const fetchedAt = Date.now()
      return series.map((point) => ({ ...point, fetchedAt }))
    })
  // The service of the sea leaves holes along the coasts.
  if (group === 'sea') return withBackup(fromFiles, fromApi)
  if (points.hasAll(keysOf(area, prefix))) return fromFiles()
  return withBackup(async () => {
    const answer = await fromApi()
    after(() => fromFiles().catch((error) => console.warn('Fichiers de prévision illisibles', error)))
    return answer
  }, fromFiles)
}

/** Decimals of the variables that need some, or that have too many. */
const DIGITS: Partial<Record<GridVariable, number>> = {
  temperature_2m: 1,
  precipitation: 1,
  snowfall: 2,
  wind_speed_10m: 1,
  pressure_msl: 1,
  visibility: -1,
  uv_index: 1,
  wave_height: 1,
}

/** Values of all the cells, hour after hour. Null when there is not a single one. */
function packValues(cells: PointSeries[], name: GridVariable, instants: number[]): PackedValues | null {
  const digits = DIGITS[name] ?? 0
  const scale = 10 ** digits
  const last = cells.map(() => 0)
  let known = false
  const steps = instants.flatMap((instant) =>
    cells.map((point, cell) => {
      const value = point.values[name]?.[Math.floor((instant - point.start) / HOUR_MS)] ?? NaN
      if (Number.isNaN(value)) return null
      known = true
      const whole = Math.round(value * scale)
      const step = whole - last[cell]
      last[cell] = whole
      return step
    }),
  )
  return known ? { digits, steps } : null
}

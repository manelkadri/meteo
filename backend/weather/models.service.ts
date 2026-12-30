import 'server-only'
import { ApiError, type ApiErrorKind } from '@/shared/errors'
import {
  FORECAST_DAYS,
  MODEL_IDS,
  MODEL_VARIABLES,
  type HourlySeries,
  type ModelForecast,
  type ModelId,
  type ModelsForecast,
} from '@/shared/forecast'
import { MemoryCache } from '../cache/memory-cache'
import {
  FORECAST_TTL_MS,
  STALE_FORECAST_MS,
  callOpenMeteo,
  hasValues,
  pickSeries,
  pointKey,
  pointParams,
  toTimes,
  type RawLocation,
} from './open-meteo'

/** One entry per model and place: a model that fails is asked again without the others. */
const cache = new MemoryCache<LoadedModel>(FORECAST_TTL_MS, 400, STALE_FORECAST_MS)

interface LoadedModel {
  timeZone?: string
  times: string[]
  forecast: ModelForecast
}

function failed(id: ModelId, failure: ApiErrorKind): LoadedModel {
  return { times: [], forecast: { id, failure, hourly: {} } }
}

/** "Not covered" is an answer worth keeping. Any other failure is thrown. */
async function loadModel(id: ModelId, lat: number, lng: number): Promise<LoadedModel> {
  try {
    const raw = await callOpenMeteo<RawLocation>(
      'forecast',
      {
        ...pointParams(lat, lng),
        hourly: MODEL_VARIABLES.join(','),
        models: id,
        forecast_days: FORECAST_DAYS,
        timezone: 'auto',
        wind_speed_unit: 'kmh',
      },
      25_000,
    )
    const hourly = pickSeries(raw.hourly, MODEL_VARIABLES)
    if (!Object.values(hourly).some(hasValues)) return failed(id, 'unavailable')
    return { timeZone: raw.timezone, times: toTimes(raw.hourly), forecast: { id, hourly } }
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unavailable') return failed(id, 'unavailable')
    throw error
  }
}

function alignOn(axis: string[], times: string[], series: HourlySeries): HourlySeries {
  const byTime = new Map(times.map((time, index) => [time, series[index] ?? null]))
  return axis.map((time) => byTime.get(time) ?? null)
}

/**
 * Each model is requested on its own, so that "not covered" and "call failed" stay distinct,
 * then every series is aligned on one hourly axis.
 */
export async function getModelsForecast(lat: number, lng: number): Promise<ModelsForecast> {
  const calls = await Promise.allSettled(
    MODEL_IDS.map((id) => cache.getOrLoad(`${id},${pointKey(lat, lng)}`, () => loadModel(id, lat, lng))),
  )
  const [first] = calls
  if (first.status === 'rejected' && calls.every((call) => call.status === 'rejected')) throw first.reason

  const results = calls.map((call, index) => {
    if (call.status === 'fulfilled') return call.value
    return failed(MODEL_IDS[index], call.reason instanceof ApiError ? call.reason.kind : 'http')
  })
  const times = [...new Set(results.flatMap((result) => result.times))].sort()
  const models = results.map(({ times: ownTimes, forecast }) => ({
    ...forecast,
    hourly: Object.fromEntries(
      Object.entries(forecast.hourly).map(([name, series]) => [name, alignOn(times, ownTimes, series)]),
    ),
  }))
  const timeZone = results.find((result) => result.timeZone)?.timeZone ?? 'UTC'
  return { timeZone, times, models }
}

import 'server-only'
import { ApiError, errorMessage } from '@/shared/errors'
import {
  FORECAST_DAYS,
  FORECAST_MODELS,
  MODEL_VARIABLES,
  type HourlySeries,
  type ModelForecast,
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

type Model = (typeof FORECAST_MODELS)[number]

interface LoadedModel {
  timeZone?: string
  times: string[]
  forecast: ModelForecast
}

function failure(model: Model, status: 'unavailable' | 'error', message: string): LoadedModel {
  return { times: [], forecast: { ...model, status, message, hourly: {} } }
}

/** "Not covered" is an answer worth keeping. Any other failure is thrown. */
async function loadModel(model: Model, lat: number, lng: number): Promise<LoadedModel> {
  try {
    const raw = await callOpenMeteo<RawLocation>(
      'forecast',
      {
        ...pointParams(lat, lng),
        hourly: MODEL_VARIABLES.join(','),
        models: model.id,
        forecast_days: FORECAST_DAYS,
        timezone: 'auto',
        wind_speed_unit: 'kmh',
      },
      25_000,
    )
    const hourly = pickSeries(raw.hourly, MODEL_VARIABLES)
    if (!Object.values(hourly).some(hasValues)) return failure(model, 'unavailable', 'Aucune donnée pour ce lieu.')
    return { timeZone: raw.timezone, times: toTimes(raw.hourly), forecast: { ...model, status: 'ok', hourly } }
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unavailable') {
      return failure(model, 'unavailable', 'Hors de la zone couverte par le modèle.')
    }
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
    FORECAST_MODELS.map((model) =>
      cache.getOrLoad(`${model.id},${pointKey(lat, lng)}`, () => loadModel(model, lat, lng)),
    ),
  )
  const [first] = calls
  if (first.status === 'rejected' && calls.every((call) => call.status === 'rejected')) throw first.reason

  const results = calls.map((call, index) =>
    call.status === 'fulfilled' ? call.value : failure(FORECAST_MODELS[index], 'error', errorMessage(call.reason)),
  )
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

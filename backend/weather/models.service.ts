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
import { callOpenMeteo, hasValues, pickSeries, pointKey, pointParams, toTimes, type RawLocation } from './open-meteo'

export const MODELS_TTL_SECONDS = 10 * 60

const cache = new MemoryCache<ModelsForecast>(MODELS_TTL_SECONDS * 1000, 100)

type Model = (typeof FORECAST_MODELS)[number]

interface LoadedModel {
  timeZone?: string
  times: string[]
  forecast: ModelForecast
}

async function loadModel(model: Model, lat: number, lng: number): Promise<LoadedModel> {
  const failure = (status: 'unavailable' | 'error', message: string): LoadedModel => ({
    times: [],
    forecast: { ...model, status, message, hourly: {} },
  })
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
    if (!Object.values(hourly).some(hasValues)) return failure('unavailable', 'Aucune donnée pour ce lieu.')
    return { timeZone: raw.timezone, times: toTimes(raw.hourly), forecast: { ...model, status: 'ok', hourly } }
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unavailable') {
      return failure('unavailable', 'Hors de la zone couverte par le modèle.')
    }
    return failure('error', errorMessage(error))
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
export function getModelsForecast(lat: number, lng: number): Promise<ModelsForecast> {
  return cache.getOrLoad(pointKey(lat, lng), async () => {
    const results = await Promise.all(FORECAST_MODELS.map((model) => loadModel(model, lat, lng)))
    if (results.every((result) => result.forecast.status === 'error')) {
      // Nothing worth caching: let the caller retry.
      throw new ApiError('network', results[0].forecast.message ?? 'Modèles injoignables.')
    }
    const times = [...new Set(results.flatMap((result) => result.times))].sort()
    const models = results.map(({ times: ownTimes, forecast }) => ({
      ...forecast,
      hourly: Object.fromEntries(
        Object.entries(forecast.hourly).map(([name, series]) => [name, alignOn(times, ownTimes, series)]),
      ),
    }))
    const timeZone = results.find((result) => result.timeZone)?.timeZone ?? 'UTC'
    return { timeZone, times, models, fetchedAt: Date.now() }
  })
}

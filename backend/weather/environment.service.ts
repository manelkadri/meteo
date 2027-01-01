import 'server-only'
import { ApiError } from '@/shared/errors'
import {
  AIR_VARIABLES,
  FORECAST_DAYS,
  SEA_VARIABLES,
  type AirForecast,
  type FloodForecast,
  type SeaForecast,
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
  toSeries,
  toTimes,
  type RawLocation,
} from './open-meteo'

const airCache = new MemoryCache<AirForecast>(FORECAST_TTL_MS, 200, STALE_FORECAST_MS)
const seaCache = new MemoryCache<SeaForecast | null>(FORECAST_TTL_MS, 200, STALE_FORECAST_MS)
const floodCache = new MemoryCache<FloodForecast>(FORECAST_TTL_MS, 200, STALE_FORECAST_MS)

/** Air quality, UV index and pollens (Copernicus CAMS). */
export function getAirForecast(lat: number, lng: number): Promise<AirForecast> {
  return airCache.getOrLoad(pointKey(lat, lng), async () => {
    const raw = await callOpenMeteo<RawLocation>('air', {
      ...pointParams(lat, lng),
      hourly: AIR_VARIABLES.join(','),
      forecast_days: FORECAST_DAYS,
      timezone: 'auto',
    })
    return {
      timeZone: raw.timezone ?? 'UTC',
      times: toTimes(raw.hourly),
      hourly: pickSeries(raw.hourly, AIR_VARIABLES),
    }
  })
}

/** Waves, water and currents (Copernicus Marine). Null away from the sea. */
export function getSeaForecast(lat: number, lng: number): Promise<SeaForecast | null> {
  return seaCache.getOrLoad(pointKey(lat, lng), async () => {
    const raw = await callOpenMeteo<RawLocation>('marine', {
      ...pointParams(lat, lng),
      hourly: SEA_VARIABLES.join(','),
      forecast_days: FORECAST_DAYS,
      timezone: 'auto',
    })
    const hourly = pickSeries(raw.hourly, SEA_VARIABLES)
    return hasValues(hourly.wave_height) ? { timeZone: raw.timezone ?? 'UTC', times: toTimes(raw.hourly), hourly } : null
  })
}

interface RawFlood {
  daily?: RawLocation['hourly']
  daily_units?: Record<string, string>
}

/** River discharge over seven days (GloFAS). */
export function getFloodForecast(lat: number, lng: number): Promise<FloodForecast> {
  return floodCache.getOrLoad(pointKey(lat, lng), async () => {
    const raw = await callOpenMeteo<RawFlood>('flood', {
      ...pointParams(lat, lng),
      daily: 'river_discharge,river_discharge_max',
      forecast_days: 7,
      timezone: 'auto',
    })
    if (!raw.daily) throw new ApiError('parse', 'Réponse inattendue du service hydrologique.')
    return {
      times: toTimes(raw.daily),
      discharge: toSeries(raw.daily.river_discharge),
      dischargeMax: toSeries(raw.daily.river_discharge_max),
      unit: raw.daily_units?.river_discharge ?? 'm³/s',
    }
  })
}

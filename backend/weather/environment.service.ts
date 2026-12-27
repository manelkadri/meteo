import 'server-only'
import { ApiError } from '@/shared/errors'
import { AIR_VARIABLES, FORECAST_DAYS, type AirForecast, type FloodForecast } from '@/shared/forecast'
import { MemoryCache } from '../cache/memory-cache'
import { callOpenMeteo, pickSeries, pointKey, pointParams, toSeries, toTimes, type RawLocation } from './open-meteo'

export const AIR_TTL_SECONDS = 20 * 60
export const FLOOD_TTL_SECONDS = 60 * 60

const airCache = new MemoryCache<AirForecast>(AIR_TTL_SECONDS * 1000, 200)
const floodCache = new MemoryCache<FloodForecast>(FLOOD_TTL_SECONDS * 1000, 200)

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
      fetchedAt: Date.now(),
    }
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
      fetchedAt: Date.now(),
    }
  })
}

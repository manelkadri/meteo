import 'server-only'
import {
  FORECAST_DAYS,
  LEVEL_QUANTITIES,
  PRESSURE_LEVELS,
  SURFACE_VARIABLES,
  type PointForecast,
  type PointVariable,
} from '@/shared/forecast'
import { MemoryCache } from '../cache/memory-cache'
import {
  FORECAST_TTL_MS,
  STALE_FORECAST_MS,
  callOpenMeteo,
  pickSeries,
  pointKey,
  pointParams,
  toTimes,
  type RawLocation,
} from './open-meteo'

const VARIABLES: PointVariable[] = [
  ...SURFACE_VARIABLES,
  ...PRESSURE_LEVELS.flatMap((level) => LEVEL_QUANTITIES.map((quantity) => `${quantity}_${level}hPa` as const)),
]

const cache = new MemoryCache<PointForecast>(FORECAST_TTL_MS, 200, STALE_FORECAST_MS)

/** Surface and upper-air forecast at one place, in the time zone of that place. */
export function getPointForecast(lat: number, lng: number): Promise<PointForecast> {
  return cache.getOrLoad(pointKey(lat, lng), async () => {
    const raw = await callOpenMeteo<RawLocation>('forecast', {
      ...pointParams(lat, lng),
      hourly: VARIABLES.join(','),
      forecast_days: FORECAST_DAYS,
      timezone: 'auto',
      wind_speed_unit: 'kmh',
    })
    return {
      latitude: raw.latitude,
      longitude: raw.longitude,
      elevation: raw.elevation,
      timeZone: raw.timezone ?? 'UTC',
      times: toTimes(raw.hourly),
      hourly: pickSeries(raw.hourly, VARIABLES),
    }
  })
}

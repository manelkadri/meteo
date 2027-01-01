import 'server-only'
import { AUTO_MODEL, type HourlySeries, type ModelChoice } from '@/shared/forecast'
import { fetchJson } from '../http/fetch-json'

const ENDPOINTS = {
  forecast: 'https://api.open-meteo.com/v1/forecast',
  air: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  flood: 'https://flood-api.open-meteo.com/v1/flood',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
  place: 'https://geocoding-api.open-meteo.com/v1/get',
} as const

/** The models are recomputed every three to six hours: asking more often would only spend the quota. */
export const FORECAST_TTL_MS = 60 * 60 * 1000
/** When the source fails, an expired forecast is still served for this long. */
export const STALE_FORECAST_MS = 6 * 60 * 60 * 1000

type RawSeries = Array<number | string | null>

export interface RawLocation {
  latitude: number
  longitude: number
  elevation: number
  timezone?: string
  hourly: Record<string, RawSeries | undefined>
}

export function callOpenMeteo<T>(
  endpoint: keyof typeof ENDPOINTS,
  params: Record<string, string | number>,
  timeoutMs?: number,
): Promise<T> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  return fetchJson<T>(`${ENDPOINTS[endpoint]}?${query}`, { timeoutMs })
}

/** Numbers stay numbers, anything missing or unreadable becomes null (never zero). */
export function toSeries(raw: RawSeries | undefined): HourlySeries {
  return (raw ?? []).map((value) => {
    if (value === null || value === '') return null
    const numeric = Number(value)
    return Number.isFinite(numeric) ? numeric : null
  })
}

export function toTimes(raw: Record<string, RawSeries | undefined>): string[] {
  return (raw.time ?? []).map(String)
}

export function pickSeries<K extends string>(
  raw: Record<string, RawSeries | undefined>,
  names: readonly K[],
): Partial<Record<K, HourlySeries>> {
  const result: Partial<Record<K, HourlySeries>> = {}
  for (const name of names) if (raw[name]) result[name] = toSeries(raw[name])
  return result
}

export function hasValues(series: HourlySeries | undefined): boolean {
  return series?.some((value) => value !== null) ?? false
}

/** Four decimals (about 10 m): enough for the height correction, stable enough for the cache. */
export function pointKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`
}

export function pointParams(lat: number, lng: number) {
  return { latitude: lat.toFixed(4), longitude: lng.toFixed(4) }
}

/** Without a model, the source chooses the best one. */
export function modelParam(model: ModelChoice): Record<string, string> {
  return model === AUTO_MODEL ? {} : { models: model }
}

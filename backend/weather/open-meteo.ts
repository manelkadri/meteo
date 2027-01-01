import 'server-only'
import { ApiError, type ApiErrorKind } from '@/shared/errors'
import type { HourlySeries } from '@/shared/forecast'
import { fetchJson } from '../http/fetch-json'

const ENDPOINTS = {
  forecast: 'https://api.open-meteo.com/v1/forecast',
  marine: 'https://marine-api.open-meteo.com/v1/marine',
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

type Endpoint = keyof typeof ENDPOINTS

const MINUTE_MS = 60_000
/** Each limit starts again with the next minute, hour or day of universal time. */
const QUOTA_MS: Partial<Record<ApiErrorKind, number>> = {
  quota: MINUTE_MS,
  'quota-minute': MINUTE_MS,
  'quota-hour': 60 * MINUTE_MS,
  'quota-day': 24 * 60 * MINUTE_MS,
}

/** Services that have said no, and until when. Asking again before would only waste the time of the visitor. */
const exhausted = new Map<Endpoint, { error: ApiError; until: number }>()

export async function callOpenMeteo<T>(
  endpoint: Endpoint,
  params: Record<string, string | number>,
  timeoutMs?: number,
): Promise<T> {
  const limit = exhausted.get(endpoint)
  if (limit && limit.until > Date.now()) throw limit.error
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  try {
    return await fetchJson<T>(`${ENDPOINTS[endpoint]}?${query}`, { timeoutMs })
  } catch (error) {
    const period = error instanceof ApiError && QUOTA_MS[error.kind]
    if (period) exhausted.set(endpoint, { error, until: (Math.floor(Date.now() / period) + 1) * period })
    throw error
  }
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

/**
 * Each hour takes the first model that has a value. The names carry the one of their model, except when a single one
 * answers.
 */
export function mergeModels<K extends string>(
  raw: RawLocation['hourly'],
  names: readonly K[],
  modelsOf: (name: K) => readonly string[],
): Partial<Record<K, HourlySeries>> {
  const merged: Partial<Record<K, HourlySeries>> = {}
  for (const name of names) {
    const all = [raw[name], ...modelsOf(name).map((model) => raw[`${name}_${model}`])].flatMap((series) =>
      series ? [toSeries(series)] : [],
    )
    if (all.length > 0) merged[name] = all[0].map((_, hour) => all.find((one) => one[hour] !== null)?.[hour] ?? null)
  }
  return merged
}

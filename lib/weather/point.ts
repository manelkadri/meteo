import { ApiError, errorMessage, fetchJson } from './http'
import { FORECAST_DAYS } from './grid'

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast'
const AIR_ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality'
const FLOOD_ENDPOINT = 'https://flood-api.open-meteo.com/v1/flood'

export const SURFACE_VARIABLES = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'dew_point_2m',
  'precipitation',
  'precipitation_probability',
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
] as const

export const AIR_VARIABLES = [
  'european_aqi',
  'pm2_5',
  'pm10',
  'nitrogen_dioxide',
  'ozone',
  'sulphur_dioxide',
  'carbon_monoxide',
  'uv_index',
  'alder_pollen',
  'birch_pollen',
  'grass_pollen',
  'mugwort_pollen',
  'olive_pollen',
  'ragweed_pollen',
] as const

/** Pressure levels, shown surface-first. */
export const PRESSURE_LEVELS = [1000, 925, 850, 700, 500, 300] as const

const LEVEL_SUFFIXES = [
  'temperature',
  'cloud_cover',
  'wind_speed',
  'wind_direction',
  'geopotential_height',
] as const

export const LEVEL_VARIABLES = PRESSURE_LEVELS.flatMap((level) =>
  LEVEL_SUFFIXES.map((suffix) => `${suffix}_${level}hPa`),
)

export type HourlySeries = (number | null)[]

export interface PointDetail {
  latitude: number
  longitude: number
  elevation: number
  /** IANA time zone of the point, resolved by Open-Meteo (`timezone=auto`). */
  timezone: string
  times: string[]
  hourly: Record<string, HourlySeries>
}

export interface PointAir {
  times: string[]
  hourly: Record<string, HourlySeries>
  fetchedAt: number
}

export interface FloodForecast {
  times: string[]
  discharge: HourlySeries
  dischargeMean: HourlySeries
  dischargeMax: HourlySeries
  unit: string
  fetchedAt: number
}

export type AnalysisTab = 'hourly' | 'vertical' | 'models' | 'environment'

export interface ModelMeta {
  id: string
  name: string
  color: string
  origin: string
}

/** The four models already configured in MétéoGIS — identifiers checked against Open-Meteo. */
export const COMPARE_MODELS: ModelMeta[] = [
  { id: 'arome_france_hd', name: 'AROME HD', color: '#f2a93b', origin: 'Météo-France · 1,5 km' },
  { id: 'arome_france', name: 'AROME', color: '#e06c4b', origin: 'Météo-France · 2,5 km' },
  { id: 'icon_d2', name: 'ICON-D2', color: '#6fc3d9', origin: 'DWD · 2 km' },
  { id: 'ecmwf_ifs025', name: 'ECMWF IFS', color: '#b8a6f5', origin: 'CEPMMT · 25 km' },
]

export type ModelVariable = 'temperature_2m' | 'wind_speed_10m' | 'wind_direction_10m' | 'precipitation' | 'cloud_cover'

export interface ModelVariableMeta {
  id: ModelVariable
  label: string
  shortLabel: string
  unit: string
  circular?: boolean
}

export const MODEL_VARIABLES: ModelVariableMeta[] = [
  { id: 'temperature_2m', label: 'Température à 2 m', shortLabel: 'Température', unit: '°C' },
  { id: 'wind_speed_10m', label: 'Vent à 10 m', shortLabel: 'Vent', unit: 'km/h' },
  { id: 'wind_direction_10m', label: 'Direction du vent', shortLabel: 'Direction', unit: '°', circular: true },
  { id: 'precipitation', label: 'Pluie horaire', shortLabel: 'Pluie', unit: 'mm/h' },
  { id: 'cloud_cover', label: 'Couverture nuageuse', shortLabel: 'Nuages', unit: '%' },
]

export const MODEL_VARIABLE_BY_ID: Record<ModelVariable, ModelVariableMeta> = Object.fromEntries(
  MODEL_VARIABLES.map((variable) => [variable.id, variable]),
) as Record<ModelVariable, ModelVariableMeta>

/** A mean or spread is only meaningful with at least two independent models. */
export const MIN_MODELS_FOR_MEAN = 2

export type ModelStatus = 'ok' | 'unavailable' | 'error'

export interface ModelSeries extends ModelMeta {
  status: ModelStatus
  statusMessage?: string
  availableVariables: ModelVariable[]
  variables: Partial<Record<ModelVariable, HourlySeries>>
}

export interface PointModels {
  times: string[]
  models: ModelSeries[]
  fetchedAt: number
}

export interface VariableStats {
  /** Number of models that provide a finite value at this time step. */
  count: number
  mean: number | null
  min: number | null
  max: number | null
  /** max − min, only with at least two models. */
  spread: number | null
  /** Population standard deviation, only with at least two models (not defined for circular data). */
  std: number | null
  perModel: { id: string; value: number | null }[]
}

interface RawForecast {
  latitude: number
  longitude: number
  elevation: number
  timezone?: string
  hourly_units?: Record<string, string>
  hourly: Record<string, Array<number | string | null>>
}

function extractHourly(raw: RawForecast): { times: string[]; hourly: Record<string, HourlySeries> } {
  const times = (raw.hourly.time ?? []).map(String)
  const hourly: Record<string, HourlySeries> = {}
  for (const [key, value] of Object.entries(raw.hourly)) {
    if (key === 'time') continue
    hourly[key] = value.map((v) => (v == null ? null : Number(v)))
  }
  return { times, hourly }
}

export async function fetchPointDetail(lat: number, lng: number, signal?: AbortSignal): Promise<PointDetail> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    hourly: [...SURFACE_VARIABLES, ...LEVEL_VARIABLES].join(','),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'auto',
    wind_speed_unit: 'kmh',
  })
  const raw = await fetchJson<RawForecast>(`${FORECAST_ENDPOINT}?${params.toString()}`, {
    signal,
    api: 'Open-Meteo forecast',
  })
  const { times, hourly } = extractHourly(raw)
  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevation: raw.elevation,
    timezone: raw.timezone ?? 'UTC',
    times,
    hourly,
  }
}

interface RawModelResult {
  meta: ModelMeta
  status: ModelStatus
  statusMessage?: string
  times: string[]
  hourly: Partial<Record<ModelVariable, HourlySeries>>
}

async function fetchModelRaw(meta: ModelMeta, lat: number, lng: number, signal?: AbortSignal): Promise<RawModelResult> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    hourly: MODEL_VARIABLES.map((variable) => variable.id).join(','),
    models: meta.id,
    forecast_days: String(FORECAST_DAYS),
    timezone: 'auto',
    wind_speed_unit: 'kmh',
  })
  try {
    const raw = await fetchJson<RawForecast>(`${FORECAST_ENDPOINT}?${params.toString()}`, {
      signal,
      timeoutMs: 25_000,
      api: 'Open-Meteo forecast',
    })
    const { times, hourly } = extractHourly(raw)
    const variables: Partial<Record<ModelVariable, HourlySeries>> = {}
    const availableVariables: ModelVariable[] = []
    for (const variable of MODEL_VARIABLES) {
      const series = hourly[variable.id]
      if (!series) continue
      variables[variable.id] = series
      if (series.some((value) => value != null && Number.isFinite(value))) availableVariables.push(variable.id)
    }
    if (availableVariables.length === 0) {
      return {
        meta,
        status: 'unavailable',
        statusMessage: 'Variables demandées indisponibles pour ce lieu.',
        times,
        hourly: {},
      }
    }
    return { meta, status: 'ok', times, hourly: variables }
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unavailable') {
      // Open-Meteo answers HTTP 400 "No data is available for this location" outside a model's domain.
      return {
        meta,
        status: 'unavailable',
        statusMessage: 'Hors de la couverture géographique du modèle.',
        times: [],
        hourly: {},
      }
    }
    return {
      meta,
      status: 'error',
      statusMessage: `Erreur API : ${errorMessage(error)}`,
      times: [],
      hourly: {},
    }
  }
}

function alignOnTimes(sourceTimes: string[], targetTimes: string[], source: HourlySeries): HourlySeries {
  const lookup = new Map<string, number | null>()
  sourceTimes.forEach((time, index) => lookup.set(time, source[index] ?? null))
  return targetTimes.map((time) => {
    const value = lookup.get(time)
    return value == null || !Number.isFinite(value) ? null : value
  })
}

/**
 * Each of the four models is requested separately so coverage failures, API errors and
 * missing values can be told apart, then all series are aligned on one hourly time axis.
 */
export async function fetchPointModels(lat: number, lng: number, signal?: AbortSignal): Promise<PointModels> {
  const settled = await Promise.allSettled(
    COMPARE_MODELS.map((meta) => fetchModelRaw(meta, lat, lng, signal)),
  )
  const raws: RawModelResult[] = settled.map((result, index) => {
    if (result.status === 'fulfilled') return result.value
    return {
      meta: COMPARE_MODELS[index],
      status: 'error',
      statusMessage: `Erreur API : ${errorMessage(result.reason)}`,
      times: [],
      hourly: {},
    }
  })

  const timeSet = new Set<string>()
  for (const raw of raws) {
    if (raw.status === 'ok') raw.times.forEach((time) => timeSet.add(time))
  }
  const times = Array.from(timeSet).sort()

  const models: ModelSeries[] = raws.map((raw) => {
    const variables: Partial<Record<ModelVariable, HourlySeries>> = {}
    for (const variable of MODEL_VARIABLES) {
      const source = raw.hourly[variable.id]
      if (!source) continue
      variables[variable.id] = alignOnTimes(raw.times, times, source)
    }
    const availableVariables =
      raw.status === 'ok'
        ? MODEL_VARIABLES.filter((variable) =>
            (variables[variable.id] ?? []).some((value) => value != null && Number.isFinite(value)),
          ).map((variable) => variable.id)
        : []
    return {
      ...raw.meta,
      status: raw.status,
      statusMessage: raw.statusMessage,
      availableVariables,
      variables,
    }
  })

  return { times, models, fetchedAt: Date.now() }
}

export async function fetchPointAir(lat: number, lng: number, signal?: AbortSignal): Promise<PointAir> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    hourly: AIR_VARIABLES.join(','),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'auto',
  })
  const raw = await fetchJson<{ hourly: Record<string, Array<number | string | null>> }>(
    `${AIR_ENDPOINT}?${params.toString()}`,
    { signal, api: 'Open-Meteo Air Quality' },
  )
  const { times, hourly } = extractHourly({ latitude: lat, longitude: lng, elevation: 0, hourly: raw.hourly })
  return { times, hourly, fetchedAt: Date.now() }
}

export async function fetchPointFlood(lat: number, lng: number, signal?: AbortSignal): Promise<FloodForecast> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    daily: 'river_discharge,river_discharge_mean,river_discharge_max',
    forecast_days: '7',
    timezone: 'auto',
  })
  const raw = await fetchJson<{
    daily?: Record<string, Array<number | string | null>>
    daily_units?: Record<string, string>
  }>(`${FLOOD_ENDPOINT}?${params.toString()}`, { signal, api: 'Open-Meteo Flood' })
  const daily = raw.daily
  if (!daily || !Array.isArray(daily.time)) throw new Error('Réponse Flood inattendue')
  const toSeries = (key: string): HourlySeries =>
    (daily[key] ?? []).map((value) => (value == null || !Number.isFinite(Number(value)) ? null : Number(value)))
  return {
    times: daily.time.map(String),
    discharge: toSeries('river_discharge'),
    dischargeMean: toSeries('river_discharge_mean'),
    dischargeMax: toSeries('river_discharge_max'),
    unit: raw.daily_units?.river_discharge ?? 'm³/s',
    fetchedAt: Date.now(),
  }
}

/**
 * Statistics for one variable at one time step. Only finite values actually returned by the
 * models are used; wind direction is averaged as unit vectors (circular mean).
 */
export function statsForModels(models: ModelSeries[], variable: ModelVariable, timeIndex: number): VariableStats {
  const meta = MODEL_VARIABLE_BY_ID[variable]
  const perModel = models.map((model) => {
    const series = model.variables[variable]
    const raw = series ? series[timeIndex] : null
    return { id: model.id, value: raw != null && Number.isFinite(raw) ? raw : null }
  })
  const values = perModel.map((item) => item.value).filter((value): value is number => value != null)
  const count = values.length
  if (count === 0) {
    return { count: 0, mean: null, min: null, max: null, spread: null, std: null, perModel }
  }
  if (meta.circular) {
    let sumSin = 0
    let sumCos = 0
    for (const value of values) {
      const rad = (value * Math.PI) / 180
      sumSin += Math.sin(rad)
      sumCos += Math.cos(rad)
    }
    const meanAngle = ((Math.atan2(sumSin / count, sumCos / count) * 180) / Math.PI + 360) % 360
    return {
      count,
      mean: count >= MIN_MODELS_FOR_MEAN ? meanAngle : null,
      min: null,
      max: null,
      spread: null,
      std: null,
      perModel,
    }
  }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const meanValue = values.reduce((sum, value) => sum + value, 0) / count
  const sufficient = count >= MIN_MODELS_FOR_MEAN
  let std: number | null = null
  if (sufficient) {
    const variance = values.reduce((sum, value) => sum + (value - meanValue) ** 2, 0) / count
    std = Math.sqrt(variance)
  }
  return {
    count,
    mean: sufficient ? meanValue : null,
    min,
    max,
    spread: sufficient ? max - min : null,
    std,
    perModel,
  }
}

export interface CommuneInfo {
  nom: string
  departement?: { code: string; nom: string }
  region?: { code: string; nom: string }
}

export async function fetchCommune(lat: number, lng: number, signal?: AbortSignal): Promise<CommuneInfo | null> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(5),
      lon: lng.toFixed(5),
      fields: 'nom,departement,region',
    })
    const response = await fetch(`https://geo.api.gouv.fr/communes?${params.toString()}`, { signal })
    if (response.ok) {
      const list = (await response.json()) as CommuneInfo[]
      if (Array.isArray(list) && list.length > 0) {
        const first = list[0]
        return {
          nom: first.nom,
          departement: first.departement ? { code: first.departement.code, nom: first.departement.nom } : undefined,
          region: first.region ? { code: first.region.code, nom: first.region.nom } : undefined,
        }
      }
    }
  } catch (error) {
    if (signal?.aborted) throw error
  }

  // Outside France (or if the French API fails), fall back to OpenStreetMap Nominatim.
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: lat.toFixed(5),
      lon: lng.toFixed(5),
      zoom: '10',
      addressdetails: '1',
      'accept-language': 'fr',
    })
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, { signal })
    if (!response.ok) return null
    const data = (await response.json()) as { name?: string; address?: Record<string, string | undefined> }
    const address = data.address ?? {}
    const nom = address.city ?? address.town ?? address.village ?? address.municipality ?? address.county ?? data.name ?? ''
    if (!nom) return null
    const departmentName = address.county ?? address.state ?? address.country
    const regionName = address.region ?? address.state ?? address.county
    return {
      nom,
      departement: departmentName ? { code: '', nom: departmentName } : undefined,
      region: regionName ? { code: '', nom: regionName } : undefined,
    }
  } catch (error) {
    if (signal?.aborted) throw error
    return null
  }
}

export interface PlaceResult {
  id: number
  name: string
  latitude: number
  longitude: number
  elevation?: number
  admin1?: string
  admin2?: string
  country?: string
  country_code?: string
  /** IANA time zone provided by the Open-Meteo geocoder. */
  timezone?: string
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceResult[]> {
  const params = new URLSearchParams({
    name: query,
    count: '7',
    language: 'fr',
    format: 'json',
  })
  const json = await fetchJson<{ results?: PlaceResult[] }>(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
    { signal, api: 'Open-Meteo Geocoding' },
  )
  return Array.isArray(json.results) ? json.results : []
}

export function placeSubtitle(place: PlaceResult): string {
  const bits = [place.admin2, place.admin1].filter(Boolean)
  const area = bits.length > 0 ? bits.join(', ') : (place.country ?? '')
  return place.country_code && place.country_code !== 'FR' ? `${area} · ${place.country_code}` : area
}

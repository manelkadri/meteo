import type { BBox } from './grid'

/** Contracts of the internal API: what `backend/` returns and what `frontend/` receives. */

export const FORECAST_DAYS = 3

export type HourlySeries = (number | null)[]

// Grid -----------------------------------------------------------------------

/** Ten at most: beyond, the source counts each point as several calls. */
export const GRID_VARIABLES = [
  'temperature_2m',
  'relative_humidity_2m',
  'precipitation',
  'snowfall',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'wind_speed_10m',
  'wind_direction_10m',
  'pressure_msl',
] as const

export type GridVariable = (typeof GRID_VARIABLES)[number]

export interface GridForecast {
  bounds: BBox
  cols: number
  rows: number
  timeZone: string
  times: string[]
  /** Flat arrays indexed as `time * cells + cell`, cells ordered north to south, west to east. */
  values: Record<GridVariable, HourlySeries>
  fetchedAt: number
}

// Point ----------------------------------------------------------------------

export const SURFACE_VARIABLES = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'dew_point_2m',
  'precipitation',
  'precipitation_probability',
  /** Centimetres fallen in the hour. */
  'snowfall',
  /** Metres on the ground. */
  'snow_depth',
  'pressure_msl',
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
] as const

/** Pressure levels in hPa, surface first. */
export const PRESSURE_LEVELS = [1000, 925, 850, 700, 500, 300] as const

export const LEVEL_QUANTITIES = [
  'temperature',
  'cloud_cover',
  'wind_speed',
  'wind_direction',
  'geopotential_height',
] as const

export type PressureLevel = (typeof PRESSURE_LEVELS)[number]
export type LevelQuantity = (typeof LEVEL_QUANTITIES)[number]
export type LevelVariable = `${LevelQuantity}_${PressureLevel}hPa`
export type PointVariable = (typeof SURFACE_VARIABLES)[number] | LevelVariable

export interface PointForecast {
  latitude: number
  longitude: number
  elevation: number
  /** IANA time zone of the place. */
  timeZone: string
  times: string[]
  hourly: Partial<Record<PointVariable, HourlySeries>>
}

// Models ---------------------------------------------------------------------

/** Identifiers checked against Open-Meteo. */
export const FORECAST_MODELS = [
  { id: 'arome_france_hd', name: 'AROME HD', origin: 'Météo-France, 1,5 km' },
  { id: 'arome_france', name: 'AROME', origin: 'Météo-France, 2,5 km' },
  { id: 'icon_d2', name: 'ICON-D2', origin: 'DWD, 2 km' },
  { id: 'ecmwf_ifs025', name: 'ECMWF IFS', origin: 'CEPMMT, 25 km' },
] as const

export type ModelId = (typeof FORECAST_MODELS)[number]['id']

export const MODEL_VARIABLES = [
  'temperature_2m',
  'wind_speed_10m',
  'wind_direction_10m',
  'precipitation',
  'cloud_cover',
] as const

export type ModelVariable = (typeof MODEL_VARIABLES)[number]

export interface ModelForecast {
  id: ModelId
  name: string
  origin: string
  /** `unavailable`: outside the model coverage. `error`: the call failed. */
  status: 'ok' | 'unavailable' | 'error'
  message?: string
  hourly: Partial<Record<ModelVariable, HourlySeries>>
}

export interface ModelsForecast {
  timeZone: string
  times: string[]
  models: ModelForecast[]
}

// Environment ----------------------------------------------------------------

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

export type AirVariable = (typeof AIR_VARIABLES)[number]

export interface AirForecast {
  timeZone: string
  times: string[]
  hourly: Partial<Record<AirVariable, HourlySeries>>
}

export interface FloodForecast {
  /** Days, as YYYY-MM-DD. */
  times: string[]
  discharge: HourlySeries
  /** Highest member of the ensemble. */
  dischargeMax: HourlySeries
  unit: string
}

// Places ---------------------------------------------------------------------

export interface Place {
  id: number
  name: string
  latitude: number
  longitude: number
  /** Department, region or country, ready to display. */
  area: string
  timeZone?: string
}

export interface Locality {
  name: string
  department?: string
  region?: string
}

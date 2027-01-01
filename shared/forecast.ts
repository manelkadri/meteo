import type { ApiErrorKind } from './errors'
import type { BBox } from './grid'

/** Contracts of the internal API: what `backend/` returns and what `frontend/` receives. */

export const FORECAST_DAYS = 7

export type HourlySeries = (number | null)[]

// Models ---------------------------------------------------------------------

/** Identifiers checked against Open-Meteo. Each joins the fine and the global versions of one weather service. */
export const MODEL_IDS = ['meteofrance_seamless', 'icon_seamless', 'ecmwf_ifs025', 'gfs_seamless'] as const

export type ModelId = (typeof MODEL_IDS)[number]

/** Météo-France for the first two days around France, the European Centre everywhere else and after. */
export const AUTO_MODEL = 'best_match'

/** Model of the map and of the analysis of a place. */
export type ModelChoice = typeof AUTO_MODEL | ModelId

export const MODEL_CHOICES: ModelChoice[] = [AUTO_MODEL, ...MODEL_IDS]

// Grid -----------------------------------------------------------------------

/** Pressure levels (hPa) at which the map can show the wind. */
export const WIND_LEVELS = [925, 850, 700, 500, 300] as const

type WindLevelVariable = `wind_${'speed' | 'direction'}_${(typeof WIND_LEVELS)[number]}hPa`

/**
 * Variables asked together. Ten at most in a group: beyond, the API counts each point as several calls. Only the
 * first group is always loaded, the others wait for a layer that needs them.
 */
export const GRID_GROUPS = {
  base: [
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
  ],
  hazards: ['wind_gusts_10m', 'wind_direction_10m', 'freezing_level_height', 'visibility', 'cape'],
  upperWind: WIND_LEVELS.flatMap((level): WindLevelVariable[] => [
    `wind_speed_${level}hPa`,
    `wind_direction_${level}hPa`,
  ]),
  /** From Copernicus CAMS, whatever the weather model. The level of pollen is ours: see `pollenLevel`. */
  environment: ['european_aqi', 'uv_index', 'pollen_level'],
  /** From Copernicus Marine, whatever the weather model. */
  sea: ['wave_height', 'wave_direction'],
} as const

export type GridGroup = keyof typeof GRID_GROUPS
export type GridVariable = (typeof GRID_GROUPS)[GridGroup][number]

/**
 * Values of a grid, written as whole numbers and as differences with the hour before: a hosted function cannot send
 * more than 4.5 MB, and it is a quarter less to download.
 */
export interface PackedValues {
  /** Decimals of the values. Negative for tens. */
  digits: number
  /**
   * Flat array indexed as `time * cells + cell`, cells ordered north to south, west to east. Each number is what to
   * add to the last known one of its cell.
   */
  steps: HourlySeries
}

export interface GridForecast {
  bounds: BBox
  cols: number
  rows: number
  timeZone: string
  times: string[]
  /** A variable that the model does not give is left out. */
  values: Partial<Record<GridVariable, PackedValues>>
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
  /** State of the sky, as a code of the World Meteorological Organization. */
  'weather_code',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
  /** Metres. */
  'visibility',
  /** Altitude of the 0 °C, in metres. */
  'freezing_level_height',
  /** Energy available for storms, in J/kg. */
  'cape',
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

// Comparison of the models ---------------------------------------------------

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
  /** Why there is nothing: `unavailable` outside the model coverage, anything else when the call failed. */
  failure?: ApiErrorKind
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

// Sea ------------------------------------------------------------------------

export const SEA_VARIABLES = [
  /** Metres: the mean of the highest third of the waves. Wind waves and swell together. */
  'wave_height',
  /** Where the waves come from, like the wind. */
  'wave_direction',
  /** Seconds from one wave to the next. */
  'wave_period',
  'swell_wave_height',
  'swell_wave_direction',
  'swell_wave_period',
  /** At the surface. */
  'sea_surface_temperature',
  'ocean_current_velocity',
  /** Where the water goes, unlike the wind and the waves. */
  'ocean_current_direction',
  /** Metres above the mean level of the sea, tide included. */
  'sea_level_height_msl',
] as const

export type SeaVariable = (typeof SEA_VARIABLES)[number]

export interface SeaForecast {
  timeZone: string
  times: string[]
  hourly: Partial<Record<SeaVariable, HourlySeries>>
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

export interface PlaceName {
  name: string
}

export interface Locality {
  name: string
  department?: string
  region?: string
  /** ISO code, such as "FR". */
  country?: string
}

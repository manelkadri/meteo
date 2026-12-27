import type { BBox } from './grid'

/** Contracts of the internal API: what `backend/` returns and what `frontend/` receives. */

export const FORECAST_DAYS = 7

export type HourlySeries = (number | null)[]

// Models ---------------------------------------------------------------------

/** Identifiers checked against Open-Meteo. Each joins the fine and the global versions of one weather service. */
export const FORECAST_MODELS = [
  { id: 'meteofrance_seamless', name: 'AROME et ARPEGE', origin: 'Météo-France, 1,5 à 25 km, 4 jours' },
  { id: 'icon_seamless', name: 'ICON', origin: 'DWD, Allemagne, 2 à 11 km, 7 jours' },
  { id: 'ecmwf_ifs025', name: 'IFS', origin: 'ECMWF, Europe, 25 km, 7 jours' },
  { id: 'gfs_seamless', name: 'GFS', origin: 'NOAA, États-Unis, 13 à 25 km, 7 jours' },
] as const

export type ModelId = (typeof FORECAST_MODELS)[number]['id']

/** The source takes the best model of each place. */
export const AUTO_MODEL = 'best_match'

/** Model of the map and of the analysis of a place. */
export type ModelChoice = typeof AUTO_MODEL | ModelId

export const MODEL_CHOICES: ModelChoice[] = [AUTO_MODEL, ...FORECAST_MODELS.map(({ id }) => id)]

// Grid -----------------------------------------------------------------------

/** Pressure levels (hPa) at which the map can show the wind. */
export const WIND_LEVELS = [925, 850, 700, 500, 300] as const

type WindLevelVariable = `wind_${'speed' | 'direction'}_${(typeof WIND_LEVELS)[number]}hPa`

/**
 * Variables asked together. Ten at most in a group: beyond, the source counts each point as several calls. Only the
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
} as const

export type GridGroup = keyof typeof GRID_GROUPS
export type GridVariable = (typeof GRID_GROUPS)[GridGroup][number]

export interface GridForecast {
  bounds: BBox
  cols: number
  rows: number
  timeZone: string
  times: string[]
  /**
   * Flat arrays indexed as `time * cells + cell`, cells ordered north to south, west to east. A variable that the
   * model does not give is left out.
   */
  values: Partial<Record<GridVariable, HourlySeries>>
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

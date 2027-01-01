import type { HourlySeries, ModelChoice, ModelForecast, ModelId, ModelVariable } from '@/shared/forecast'
import { CHART_COLORS } from './chart-colors'

export interface ComparedVariable {
  id: ModelVariable
  unit: string
  digits: number
  /** Spreads between models (max minus min) below which they agree, then partly agree. */
  agreement?: [good: number, partial: number]
}

export const COMPARED_VARIABLES: ComparedVariable[] = [
  { id: 'temperature_2m', unit: '°C', digits: 1, agreement: [1, 2.5] },
  { id: 'wind_speed_10m', unit: 'km/h', digits: 0, agreement: [3, 8] },
  { id: 'wind_direction_10m', unit: '°', digits: 0 },
  { id: 'precipitation', unit: 'mm/h', digits: 1, agreement: [0.5, 2] },
  { id: 'cloud_cover', unit: '%', digits: 0, agreement: [10, 25] },
]

export const MODEL_COLORS: Record<ModelId, string> = {
  meteofrance_seamless: CHART_COLORS.blue,
  icon_seamless: CHART_COLORS.orange,
  ecmwf_ifs025: CHART_COLORS.aqua,
  gfs_seamless: CHART_COLORS.yellow,
}

/** Weather service behind each choice, for the credits of the map. */
export const MODEL_SOURCES: Record<ModelChoice, string> = {
  best_match: 'Météo-France, ECMWF',
  meteofrance_seamless: 'Météo-France',
  icon_seamless: 'DWD',
  ecmwf_ifs025: 'ECMWF',
  gfs_seamless: 'NOAA',
}

/** A mean or a spread means nothing with a single model. */
export const MIN_MODELS = 2

export interface ModelStats {
  count: number
  mean: number | null
  min: number | null
  max: number | null
  spread: number | null
  deviation: number | null
}

const NO_STATS: ModelStats = { count: 0, mean: null, min: null, max: null, spread: null, deviation: null }

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Statistics over the models that have a value. Directions are averaged as vectors. */
export function computeStats(values: (number | null | undefined)[], circular: boolean): ModelStats {
  const known = values.filter((value): value is number => value != null && Number.isFinite(value))
  const count = known.length
  if (count === 0) return NO_STATS
  const enough = count >= MIN_MODELS
  if (circular) {
    const radians = known.map((value) => (value * Math.PI) / 180)
    const angle = Math.atan2(average(radians.map(Math.sin)), average(radians.map(Math.cos)))
    return { ...NO_STATS, count, mean: enough ? ((angle * 180) / Math.PI + 360) % 360 : null }
  }
  const min = Math.min(...known)
  const max = Math.max(...known)
  if (!enough) return { ...NO_STATS, count, min, max }
  const mean = average(known)
  const deviation = Math.sqrt(average(known.map((value) => (value - mean) ** 2)))
  return { count, mean, min, max, spread: max - min, deviation }
}

export function statsSeries(models: ModelForecast[], variable: ModelVariable, length: number): ModelStats[] {
  return Array.from({ length }, (_, index) =>
    computeStats(
      models.map((model) => model.hourly[variable]?.[index]),
      variable === 'wind_direction_10m',
    ),
  )
}

/** `single`: not enough models to tell. `circular`: directions have an average, but no spread. */
export type Agreement = 'single' | 'circular' | 'full' | 'partial' | 'none'

export function agreementOf(variable: ComparedVariable, stats: ModelStats): Agreement {
  if (stats.count < MIN_MODELS) return 'single'
  if (!variable.agreement || stats.spread === null) return 'circular'
  const [good, partial] = variable.agreement
  if (stats.spread <= good) return 'full'
  return stats.spread <= partial ? 'partial' : 'none'
}

/** How many models see rain, out of those that say something about it, and the highest value. */
export function rainAgreement(models: ModelForecast[], index: number) {
  const values = models
    .map((model): HourlySeries[number] | undefined => model.hourly.precipitation?.[index])
    .filter((value): value is number => value != null)
  return {
    count: values.length,
    wet: values.filter((value) => value >= 0.1).length,
    highest: Math.max(0, ...values),
  }
}

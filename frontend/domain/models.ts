import {
  FORECAST_MODELS,
  type HourlySeries,
  type ModelChoice,
  type ModelForecast,
  type ModelId,
  type ModelVariable,
} from '@/shared/forecast'
import { CHART_COLORS } from './chart-colors'
import { cardinal, formatNumber, formatQuantity, NO_VALUE } from './format'

export interface ComparedVariable {
  id: ModelVariable
  label: string
  unit: string
  digits: number
  /** Spreads between models (max minus min) below which they agree, then partly agree. */
  agreement?: [good: number, partial: number]
}

export const COMPARED_VARIABLES: ComparedVariable[] = [
  { id: 'temperature_2m', label: 'Température', unit: '°C', digits: 1, agreement: [1, 2.5] },
  { id: 'wind_speed_10m', label: 'Vent', unit: 'km/h', digits: 0, agreement: [3, 8] },
  { id: 'wind_direction_10m', label: 'Direction', unit: '°', digits: 0 },
  { id: 'precipitation', label: 'Pluie', unit: 'mm/h', digits: 1, agreement: [0.5, 2] },
  { id: 'cloud_cover', label: 'Nuages', unit: '%', digits: 0, agreement: [10, 25] },
]

export const MODEL_COLORS: Record<ModelId, string> = {
  meteofrance_seamless: CHART_COLORS.blue,
  icon_seamless: CHART_COLORS.orange,
  ecmwf_ifs025: CHART_COLORS.aqua,
  gfs_seamless: CHART_COLORS.yellow,
}

interface ModelText {
  name: string
  origin: string
  /** For the credits of the map. */
  source: string
}

const AUTOMATIC: ModelText = {
  name: 'Automatique',
  origin: 'Le meilleur modèle de chaque lieu. En France, AROME et ARPEGE, puis un modèle mondial après le 4e jour.',
  source: 'Météo-France',
}

const SOURCES: Record<ModelId, string> = {
  meteofrance_seamless: 'Météo-France',
  icon_seamless: 'DWD',
  ecmwf_ifs025: 'ECMWF',
  gfs_seamless: 'NOAA',
}

export function modelText(choice: ModelChoice): ModelText {
  const model = FORECAST_MODELS.find(({ id }) => id === choice)
  return model ? { name: model.name, origin: model.origin, source: SOURCES[model.id] } : AUTOMATIC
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

export function formatCompared(variable: ComparedVariable, value: number | null | undefined): string {
  if (variable.id !== 'wind_direction_10m') return formatQuantity(value, variable.unit, variable.digits)
  return value == null ? NO_VALUE : `${formatNumber(value)}° ${cardinal(value)}`
}

export function agreementText(variable: ComparedVariable, stats: ModelStats): string {
  if (stats.count < MIN_MODELS) return 'Il faut au moins deux modèles pour calculer une moyenne et un écart.'
  if (!variable.agreement || stats.spread === null) return 'Moyenne circulaire des directions.'
  const [good, partial] = variable.agreement
  if (stats.spread <= good) return 'Les modèles sont d’accord.'
  if (stats.spread <= partial) return 'Les modèles sont partiellement d’accord.'
  return 'Les modèles divergent : prévision incertaine.'
}

/** "2 modèles sur 4 prévoient de la pluie, au plus 1,2 mm/h". */
export function rainAgreement(models: ModelForecast[], index: number): string {
  const values = models
    .map((model): HourlySeries[number] | undefined => model.hourly.precipitation?.[index])
    .filter((value): value is number => value != null)
  if (values.length === 0) return 'Aucun modèle ne donne la pluie à cette heure.'
  const wet = values.filter((value) => value >= 0.1).length
  if (wet === 0) return `Aucun des ${values.length} modèles ne prévoit de pluie à cette heure.`
  return `${wet} modèle${wet > 1 ? 's' : ''} sur ${values.length} prévoi${wet > 1 ? 'en' : ''}t de la pluie, au plus ${formatQuantity(Math.max(...values), 'mm/h', 1)}.`
}

import type { AirVariable } from '@/shared/forecast'
import { STATUS_COLORS } from './chart-colors'

export interface LevelInfo {
  label: string
  color: string
  advice?: string
}

export interface ThresholdLevel extends LevelInfo {
  max: number
}

const LEVEL_COLORS = [STATUS_COLORS.good, STATUS_COLORS.warning, STATUS_COLORS.serious, STATUS_COLORS.critical]
const LEVEL_LABELS = ['Faible', 'Modéré', 'Élevé', 'Très élevé']

/** European Air Quality Index bands (EEA). */
export const EAQI_LEVELS: ThresholdLevel[] = [
  { max: 20, label: 'Bonne', color: STATUS_COLORS.good, advice: 'Profitez de l’extérieur sans précaution particulière.' },
  {
    max: 40,
    label: 'Moyenne',
    color: STATUS_COLORS.warning,
    advice: 'Qualité acceptable ; les personnes très sensibles peuvent être incommodées.',
  },
  {
    max: 60,
    label: 'Dégradée',
    color: STATUS_COLORS.serious,
    advice: 'Réduisez les efforts intenses prolongés si vous êtes sensible.',
  },
  {
    max: 80,
    label: 'Mauvaise',
    color: STATUS_COLORS.critical,
    advice: 'Limitez les activités physiques en plein air, surtout le soir en cas d’ozone.',
  },
  {
    max: 100,
    label: 'Très mauvaise',
    color: STATUS_COLORS.severe,
    advice: 'Évitez les efforts en extérieur ; aérez aux heures les moins polluées.',
  },
  { max: Number.POSITIVE_INFINITY, label: 'Extrêmement mauvaise', color: STATUS_COLORS.extreme, advice: 'Restez à l’intérieur.' },
]

export function eaqiLevel(value: number | null | undefined): (LevelInfo & { index: number }) | null {
  if (value == null || !Number.isFinite(value)) return null
  const index = EAQI_LEVELS.findIndex((level) => value <= level.max)
  if (index < 0) return null
  const level = EAQI_LEVELS[index]
  return { label: level.label, color: level.color, advice: level.advice, index }
}

export interface PollutantDef {
  key: AirVariable
  label: string
  unit: string
  /** Indicative thresholds (OMS / UE) in four bands: faible, modéré, élevé, très élevé. */
  thresholds: [number, number, number]
}

export const POLLUTANTS: PollutantDef[] = [
  { key: 'pm2_5', label: 'PM2,5', unit: 'µg/m³', thresholds: [10, 25, 50] },
  { key: 'pm10', label: 'PM10', unit: 'µg/m³', thresholds: [20, 40, 60] },
  { key: 'nitrogen_dioxide', label: 'NO₂', unit: 'µg/m³', thresholds: [40, 80, 120] },
  { key: 'ozone', label: 'O₃', unit: 'µg/m³', thresholds: [60, 100, 140] },
  { key: 'sulphur_dioxide', label: 'SO₂', unit: 'µg/m³', thresholds: [20, 50, 100] },
  { key: 'carbon_monoxide', label: 'CO', unit: 'µg/m³', thresholds: [1000, 4000, 10000] },
]

export function bandLevel(
  value: number | null | undefined,
  thresholds: [number, number, number],
): (LevelInfo & { index: number }) | null {
  if (value == null || !Number.isFinite(value)) return null
  const index = value <= thresholds[0] ? 0 : value <= thresholds[1] ? 1 : value <= thresholds[2] ? 2 : 3
  return { label: LEVEL_LABELS[index], color: LEVEL_COLORS[index], index }
}

export const UV_LEVELS: ThresholdLevel[] = [
  { max: 2, label: 'Faible', color: STATUS_COLORS.good, advice: 'Aucune protection particulière n’est nécessaire.' },
  { max: 5, label: 'Modéré', color: STATUS_COLORS.warning, advice: 'Protection conseillée : crème solaire et casquette vers midi.' },
  {
    max: 7,
    label: 'Élevé',
    color: STATUS_COLORS.serious,
    advice: 'Protection nécessaire : crème solaire, lunettes, recherche d’ombre.',
  },
  {
    max: 10,
    label: 'Très élevé',
    color: STATUS_COLORS.critical,
    advice: 'Évitez le soleil entre 11 h et 16 h ; protection complète.',
  },
  { max: Number.POSITIVE_INFINITY, label: 'Extrême', color: STATUS_COLORS.extreme, advice: 'Restez à l’ombre ; exposition déconseillée.' },
]

export function uvLevel(value: number | null | undefined): LevelInfo | null {
  if (value == null || !Number.isFinite(value)) return null
  const level = UV_LEVELS.find((item) => value <= item.max)
  return level ? { label: level.label, color: level.color, advice: level.advice } : null
}

export interface PollenDef {
  key: AirVariable
  label: string
  /** Indicative grains/m³ thresholds (faible / modéré / élevé / très élevé). */
  thresholds: [number, number, number]
}

export const POLLENS: PollenDef[] = [
  { key: 'grass_pollen', label: 'Graminées', thresholds: [3, 15, 50] },
  { key: 'birch_pollen', label: 'Bouleau', thresholds: [10, 30, 80] },
  { key: 'alder_pollen', label: 'Aulne', thresholds: [10, 30, 80] },
  { key: 'mugwort_pollen', label: 'Armoise', thresholds: [3, 15, 50] },
  { key: 'olive_pollen', label: 'Olivier', thresholds: [10, 30, 80] },
  { key: 'ragweed_pollen', label: 'Ambroisie', thresholds: [2, 10, 30] },
]

/** CAMS Europe pollen domain (Open-Meteo Air Quality). */
export const POLLEN_COVERAGE = { west: -25, east: 45, south: 30, north: 72 }

export function isInPollenCoverage(lng: number, lat: number): boolean {
  return lng >= POLLEN_COVERAGE.west && lng <= POLLEN_COVERAGE.east && lat >= POLLEN_COVERAGE.south && lat <= POLLEN_COVERAGE.north
}

export interface PrecipRisk {
  label: string
  color: string
  detail: string
}

/** Indicative heavy-rain reading of the hourly forecast; not an official warning. */
export function precipRisk(maxHourly: number | null, cum24: number | null): PrecipRisk {
  const hourly = maxHourly ?? 0
  const daily = cum24 ?? 0
  if (hourly >= 10 || daily >= 40) {
    return {
      label: 'Fortes pluies possibles',
      color: STATUS_COLORS.critical,
      detail: 'Intensité horaire ≥ 10 mm/h ou cumul 24 h ≥ 40 mm sur la prévision.',
    }
  }
  if (hourly >= 5 || daily >= 20) {
    return {
      label: 'Pluie soutenue possible',
      color: STATUS_COLORS.serious,
      detail: 'Intensité horaire ≥ 5 mm/h ou cumul 24 h ≥ 20 mm sur la prévision.',
    }
  }
  if (hourly >= 1 || daily >= 5) {
    return {
      label: 'Pluie faible à modérée',
      color: STATUS_COLORS.warning,
      detail: 'Cumul 24 h compris entre 5 et 20 mm, sans pic marqué.',
    }
  }
  return { label: 'Temps sec', color: STATUS_COLORS.good, detail: 'Aucun cumul significatif attendu dans les 24 prochaines heures.' }
}

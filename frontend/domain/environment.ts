import type { AirVariable } from '@/shared/forecast'
import type { Thresholds } from '@/shared/pollen'
import type { Status } from './chart-colors'

/** Position of a value on a scale. The words of each step are in the texts of the language, in the same order. */
export interface Level {
  index: number
  status: Status
}

type Value = number | null | undefined

/** `limits`: highest value of each step. Above the last one, the last step. */
function levelOf(value: Value, limits: readonly number[], steps: readonly Status[]): Level | null {
  if (value == null || !Number.isFinite(value)) return null
  const found = limits.findIndex((limit) => value <= limit)
  const index = found < 0 ? limits.length : found
  return { index, status: steps[index] }
}

const STEPS: Status[] = ['good', 'warning', 'serious', 'critical']

/** European Air Quality Index bands (EEA). */
export const airLevel = (value: Value) => levelOf(value, [20, 40, 60, 80, 100], [...STEPS, 'severe', 'extreme'])

export const uvLevel = (value: Value) => levelOf(value, [2, 5, 7, 10], [...STEPS, 'extreme'])

export const bandLevel = (value: Value, thresholds: Thresholds) => levelOf(value, thresholds, STEPS)

/** State of the sea from the height of its waves, on the scale of the World Meteorological Organization. */
export const seaLevel = (value: Value) =>
  levelOf(
    value,
    [0.1, 0.5, 1.25, 2.5, 4, 6, 9, 14],
    ['good', 'good', 'good', 'warning', 'serious', 'critical', 'severe', 'extreme', 'extreme'],
  )

/** Indicative thresholds (WHO and EU), in µg/m³. */
export const POLLUTANTS = [
  { key: 'pm2_5', thresholds: [10, 25, 50] },
  { key: 'pm10', thresholds: [20, 40, 60] },
  { key: 'nitrogen_dioxide', thresholds: [40, 80, 120] },
  { key: 'ozone', thresholds: [60, 100, 140] },
  { key: 'sulphur_dioxide', thresholds: [20, 50, 100] },
  { key: 'carbon_monoxide', thresholds: [1000, 4000, 10000] },
] as const satisfies { key: AirVariable; thresholds: Thresholds }[]

/** CAMS Europe pollen domain (Open-Meteo Air Quality). */
export const POLLEN_COVERAGE = { west: -25, east: 45, south: 30, north: 72 }

export function isInPollenCoverage(lng: number, lat: number): boolean {
  return lng >= POLLEN_COVERAGE.west && lng <= POLLEN_COVERAGE.east && lat >= POLLEN_COVERAGE.south && lat <= POLLEN_COVERAGE.north
}

/** Strongest hour (mm/h) and total of the day (mm) from which the rain goes up one step. */
const RAIN_STEPS = [
  { hourly: 1, daily: 5 },
  { hourly: 5, daily: 20 },
  { hourly: 10, daily: 40 },
]

/** Indicative heavy-rain reading of the hourly forecast; not an official warning. */
export function rainLevel(maxHourly: number | null, total24: number | null): Level {
  const index = RAIN_STEPS.filter(({ hourly, daily }) => (maxHourly ?? 0) >= hourly || (total24 ?? 0) >= daily).length
  return { index, status: STEPS[index] }
}

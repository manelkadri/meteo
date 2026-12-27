import type { PointForecast, PointVariable } from '@/shared/forecast'
import { formatQuantity } from './format'
import { hourOf } from './time'

/** A night in a tent, from the evening to the morning. */
const EVENING = 20
const MORNING = 8

/** Value to penalty, straight lines in between. */
type Curve = readonly (readonly [value: number, penalty: number])[]

const RAIN: Curve = [[0, 0], [0.5, 0.5], [2, 2], [10, 4]]
const GUSTS: Curve = [[20, 0], [40, 1], [60, 3], [90, 6]]
const COLD: Curve = [[-20, 6], [-10, 4], [0, 2], [10, 0]]
const DEW: Curve = [[0, 1], [1, 0.7], [3, 0]]
const STORMS: Curve = [[500, 0], [1500, 3]]

/** Mean cover (%) and mean wind (km/h) under which the ground loses its heat to the sky. */
const CLEAR_SKY = 25
const CALM_WIND = 10

export interface NightCriterion {
  label: string
  value: string
  /** Points taken from 10, or null when the model does not give the value. */
  penalty: number | null
}

export interface Night {
  /** First and last hour, as positions in the forecast. */
  from: number
  to: number
  /** Hour of the lowest temperature. */
  coldest: number
  lowest: number
  criteria: NightCriterion[]
  /** From 0 to 10. */
  score: number
  /** Smallest gap between the temperature and the dew point, in °C. */
  dewGap: number
  meanClouds: number
  meanWind: number
  /** Clear sky and light wind: the temperature drops much more than elsewhere. */
  clearAndCalm: boolean
}

function penaltyOf(curve: Curve, value: number): number {
  const next = curve.findIndex(([limit]) => value <= limit)
  if (next === 0) return curve[0][1]
  if (next < 0) return curve[curve.length - 1][1]
  const [[x0, y0], [x1, y1]] = [curve[next - 1], curve[next]]
  return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0)
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/** Nights of the forecast. Those that it only covers in part are left out, except the one that began yesterday. */
export function listNights(forecast: PointForecast): Night[] {
  const { times } = forecast
  const nights: Night[] = []
  times.forEach((time, from) => {
    if (hourOf(time) !== EVENING && !(from === 0 && hourOf(time) < MORNING)) return
    const to = times.findIndex((other, index) => index > from && hourOf(other) === MORNING)
    const night = to > from ? describeNight(forecast, from, to) : null
    if (night) nights.push(night)
  })
  return nights
}

/** Null when the model stops before the morning. */
function describeNight({ hourly }: PointForecast, from: number, to: number): Night | null {
  const valuesOf = (variable: PointVariable): number[] | null => {
    const values = hourly[variable]?.slice(from, to + 1) ?? []
    return values.length > 0 && values.every((value) => value !== null) ? values : null
  }
  const temperature = valuesOf('temperature_2m')
  const dewPoint = valuesOf('dew_point_2m')
  const felt = valuesOf('apparent_temperature')
  const gusts = valuesOf('wind_gusts_10m')
  const wind = valuesOf('wind_speed_10m')
  const clouds = valuesOf('cloud_cover')
  // The rain of an hour fell before it: the first one belongs to the evening.
  const rain = valuesOf('precipitation')?.slice(1)
  if (!temperature || !dewPoint || !felt || !gusts || !wind || !clouds || !rain) return null

  const lowest = Math.min(...temperature)
  const total = rain.reduce((sum, value) => sum + value, 0)
  const gust = Math.max(...gusts)
  const coldestFelt = Math.min(...felt)
  const dewGap = Math.max(0, Math.min(...temperature.map((value, index) => value - dewPoint[index])))
  const energy = valuesOf('cape')
  const criteria: NightCriterion[] = [
    { label: 'Pluie', value: formatQuantity(total, 'mm', 1), penalty: penaltyOf(RAIN, total) },
    { label: 'Rafale la plus forte', value: formatQuantity(gust, 'km/h'), penalty: penaltyOf(GUSTS, gust) },
    { label: 'Ressenti le plus froid', value: formatQuantity(coldestFelt, '°C'), penalty: penaltyOf(COLD, coldestFelt) },
    { label: 'Écart au point de rosée', value: formatQuantity(dewGap, '°C', 1), penalty: penaltyOf(DEW, dewGap) },
    {
      label: 'Énergie orageuse',
      value: formatQuantity(energy && Math.max(...energy), 'J/kg'),
      penalty: energy && penaltyOf(STORMS, Math.max(...energy)),
    },
  ]
  const meanClouds = mean(clouds)
  const meanWind = mean(wind)
  return {
    from,
    to,
    coldest: from + temperature.indexOf(lowest),
    lowest,
    criteria,
    score: Math.max(0, 10 - criteria.reduce((sum, { penalty }) => sum + (penalty ?? 0), 0)),
    dewGap,
    meanClouds,
    meanWind,
    clearAndCalm: meanClouds <= CLEAR_SKY && meanWind <= CALM_WIND,
  }
}

export type Comfort = 'good' | 'fair' | 'hard' | 'avoid'

export const COMFORT_NAMES: Record<Comfort, string> = {
  good: 'Bonne nuit',
  fair: 'Nuit correcte',
  hard: 'Nuit difficile',
  avoid: 'À éviter',
}

export function comfortOf(score: number): Comfort {
  if (score >= 8) return 'good'
  if (score >= 6) return 'fair'
  return score >= 4 ? 'hard' : 'avoid'
}

/** Water that settles on a tent, from the gap between the temperature and the dew point. */
export function dewText({ dewGap, lowest }: Night): string {
  const name = lowest <= 0 ? 'Givre' : 'Rosée'
  if (dewGap > 3) return `${name} peu probable : l’air reste assez sec.`
  if (dewGap > 1) return `${name} possible au plus froid de la nuit.`
  return `${name} probable, et brouillard possible : l’air est presque saturé.`
}

export function skyText({ clearAndCalm, meanClouds, meanWind }: Night): string {
  const facts = `Nuages ${formatQuantity(meanClouds, '%')} et vent ${formatQuantity(meanWind, 'km/h')} en moyenne`
  return clearAndCalm
    ? `Nuit claire et calme : la température chute fortement, surtout au fond des vallées. ${facts}.`
    : `Pas de nuit claire et calme. ${facts}.`
}

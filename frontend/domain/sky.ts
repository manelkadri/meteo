import type { PointForecast } from '@/shared/forecast'

export type SkyState =
  | 'clear'
  | 'mostlyClear'
  | 'partlyCloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'freezingRain'
  | 'showers'
  | 'snow'
  | 'snowShowers'
  | 'thunderstorm'
  | 'hail'

/** What the numbers do not say, by code of the World Meteorological Organization. */
const CODES: Record<number, SkyState> = {
  45: 'fog',
  48: 'fog',
  51: 'drizzle',
  53: 'drizzle',
  55: 'drizzle',
  56: 'freezingRain',
  57: 'freezingRain',
  61: 'rain',
  63: 'rain',
  65: 'rain',
  66: 'freezingRain',
  67: 'freezingRain',
  80: 'showers',
  81: 'showers',
  82: 'showers',
  85: 'snowShowers',
  86: 'snowShowers',
  95: 'thunderstorm',
  96: 'hail',
  99: 'hail',
}

/** Smallest amount that is not written as zero, in millimetres of rain or centimetres of snow. */
const VISIBLE_AMOUNT = 0.05
/** Millimetres in the hour under which rain without a code is called a drizzle. */
const DRIZZLE = 0.5

/** Rain and snow of one hour, zero when nothing worth writing falls. */
export function fallingAt({ precipitation, snowfall }: PointForecast['hourly'], index: number) {
  const visible = (amount: number | null | undefined) => (amount != null && amount >= VISIBLE_AMOUNT ? amount : 0)
  return { rain: visible(precipitation?.[index]), snow: visible(snowfall?.[index]) }
}

/**
 * State of the sky in one hour, null when the model does not say. The code and the amounts can come from two models,
 * and disagree: the amounts decide, since they are written beside the drawing.
 */
export function skyState(hourly: PointForecast['hourly'], index: number): SkyState | null {
  const code = CODES[hourly.weather_code?.[index] ?? 0]
  if (code === 'thunderstorm' || code === 'hail') return code

  const { rain, snow } = fallingAt(hourly, index)
  if (snow) return code === 'snowShowers' ? code : 'snow'
  if (rain) {
    if (code === 'drizzle' || code === 'rain' || code === 'freezingRain' || code === 'showers') return code
    return rain < DRIZZLE ? 'drizzle' : 'rain'
  }

  if (code === 'fog') return code
  const clouds = hourly.cloud_cover?.[index]
  if (clouds == null) return null
  if (clouds < 20) return 'clear'
  if (clouds < 50) return 'mostlyClear'
  return clouds < 80 ? 'partlyCloudy' : 'overcast'
}

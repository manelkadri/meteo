import { LAYERS, type LayerId } from './layers'
import { dayOf, hourOf, timeZoneCity, zonedParts } from './time'

/** Shown wherever the source has no value. */
export const NO_VALUE = '–'

/** Words that go inside the values. */
export interface ValueWords {
  /** From the north, clockwise. */
  cardinals: string[]
  /** The sign, with the space that goes before it. */
  percent: string
  perHour: string
  hour: (hour: number) => string
  duration: (hours: number, minutes: string) => string
  today: string
  tomorrow: string
  /** Steps of a scale without unit, from none to very high. */
  steps: string[]
}

type Value = number | null | undefined

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const pad2 = (value: number) => String(value).padStart(2, '0')

/** How numbers, units and dates are written in one language. */
export function createFormats(locale: string, words: ValueWords) {
  const numbers = new Map<number, Intl.NumberFormat>()
  const clocks = new Map<string, Intl.DateTimeFormat>()

  function formatNumber(value: Value, digits = 0): string {
    if (value == null || !Number.isFinite(value)) return NO_VALUE
    let formatter = numbers.get(digits)
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        // 1023 hPa, but 10 000 m.
        useGrouping: 'min2',
      })
      numbers.set(digits, formatter)
    }
    return formatter.format(value)
  }

  /** Value followed by its unit, or the "no value" mark alone. */
  function formatQuantity(value: Value, unit: string, digits = 0): string {
    const text = formatNumber(value, digits)
    if (text === NO_VALUE) return text
    if (unit === '') return text
    if (unit === '%') return text + words.percent
    return unit === '°' ? `${text}°` : `${text}\u00a0${unit}`
  }

  /** A share from 0 to 1, as a percentage. */
  const formatShare = (share: number) => formatQuantity(share * 100, '%')

  function cardinal(degrees: Value): string {
    if (degrees == null || !Number.isFinite(degrees)) return NO_VALUE
    return words.cardinals[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
  }

  function formatCoordinates(lng: number, lat: number, digits = 4): string {
    const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
    const [north, , east, , south, , west] = words.cardinals
    return `${formatNumber(Math.abs(lat), digits)}° ${lat >= 0 ? north : south}, ${formatNumber(Math.abs(wrapped), digits)}° ${wrapped >= 0 ? east : west}`
  }

  const layerUnit = (id: LayerId) => LAYERS[id].unit ?? words.perHour

  /** Name of a step: the whole part of the value counts those that are passed. Hardly more than zero is none. */
  const stepName = (value: number) => words.steps[value < 0.05 ? 0 : Math.min(words.steps.length - 1, Math.ceil(value))]

  /** Value of a layer, as the forecast gives it, written in the unit of the layer. */
  function formatLayerValue(id: LayerId, value: number): string {
    const { perUnit = 1, digits, wholeFrom = Infinity, named } = LAYERS[id]
    if (named) return stepName(value)
    const converted = value / perUnit
    return formatQuantity(converted, layerUnit(id), converted < wholeFrom ? digits : 0)
  }

  /** Length of a line, from its kilometres. */
  const formatKm = (value: number) => formatQuantity(value, 'km', value < 10 ? 2 : 1)

  const formatSlope = (value: number) => `${value > 0 ? '+' : ''}${formatQuantity(value, '%', 1)}`

  function formatDuration(minutes: number | null): string {
    if (minutes === null) return NO_VALUE
    const total = Math.round(minutes)
    return words.duration(Math.floor(total / 60), pad2(total % 60))
  }

  function dayFormatter(options: Intl.DateTimeFormatOptions) {
    const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    return (iso: string) => formatter.format(new Date(`${dayOf(iso)}T00:00:00Z`))
  }

  const longDay = dayFormatter({ weekday: 'long', day: 'numeric', month: 'long' })
  const shortDay = dayFormatter({ weekday: 'short', day: 'numeric', month: 'short' })
  /** "sam. 26", inside a sentence. */
  const dayInSentence = dayFormatter({ weekday: 'short', day: 'numeric' })

  /** "Samedi 26 décembre" */
  const dayLongLabel = (iso: string) => capitalize(longDay(iso))
  /** "Sam. 26 déc." */
  const dayShortLabel = (iso: string) => capitalize(shortDay(iso))
  /** "Sam. 26" */
  const dayTinyLabel = (iso: string) => capitalize(dayInSentence(iso))

  /** Days and hours to write under a narrow chart. The longer the period, the fewer the hours. */
  function timeAxis(times: string[]) {
    const long = times.length > 96
    return {
      days: times.flatMap((iso, index) =>
        index === 0 || dayOf(iso) !== dayOf(times[index - 1])
          ? [{ index, label: long ? dayTinyLabel(iso) : dayShortLabel(iso) }]
          : [],
      ),
      hours: times.flatMap((iso, index) => {
        const hour = hourOf(iso)
        return hour === 12 || (!long && (hour === 6 || hour === 18)) ? [{ index, hour }] : []
      }),
    }
  }

  /** "Aujourd’hui", "Demain" or the short date. */
  function relativeDayLabel(iso: string, timeZone: string, now: Date): string {
    const { year, month, day } = zonedParts(now, timeZone)
    const days = Math.round((Date.parse(dayOf(iso)) - Date.UTC(year, month - 1, day)) / 86_400_000)
    if (days === 0) return words.today
    if (days === 1) return words.tomorrow
    return dayShortLabel(iso)
  }

  /** An instant as HH:MM in the given zone. */
  function formatClock(date: Date | null | undefined, timeZone: string): string {
    if (!date || Number.isNaN(date.getTime())) return NO_VALUE
    let formatter = clocks.get(timeZone)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone })
      clocks.set(timeZone, formatter)
    }
    return formatter.format(date)
  }

  /** An instant as "lun. 28 déc., 14:00" in the given zone. */
  function formatMoment(instant: number, timeZone: string): string {
    const date = new Date(instant)
    const day = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(date)
    return `${day}, ${formatClock(date, timeZone)}`
  }

  /** Where a time zone is used: "Paris", "New York", and "Royaume-Uni" for London in French. */
  function timeZonePlace(timeZone: string): string {
    const city = timeZoneCity(timeZone)
    if (locale.startsWith('en') || city === 'Paris') return city
    const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'shortGeneric' }).formatToParts(new Date())
    // "heure : Royaume-Uni"
    const name = parts.find(({ type }) => type === 'timeZoneName')?.value
    return name?.match(/\s:\s(.+)$/)?.[1] ?? city
  }

  const regions = new Intl.DisplayNames(locale, { type: 'region' })
  /** Name of a country, from its ISO code. */
  const countryName = (code: string) => regions.of(code) ?? code

  return {
    countryName,
    timeZonePlace,
    formatNumber,
    formatQuantity,
    formatShare,
    cardinal,
    formatCoordinates,
    layerUnit,
    stepName,
    formatLayerValue,
    formatKm,
    formatSlope,
    formatDuration,
    dayInSentence,
    dayLongLabel,
    dayShortLabel,
    dayTinyLabel,
    timeAxis,
    relativeDayLabel,
    formatClock,
    formatMoment,
  }
}

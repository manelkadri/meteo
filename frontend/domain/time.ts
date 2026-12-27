import { NO_VALUE } from './format'

/**
 * Open-Meteo returns wall-clock labels ("2026-12-26T14:00") without offset. Every function here
 * takes the IANA zone those labels belong to, so that daylight saving stays correct.
 */

const partsFormatters = new Map<string, Intl.DateTimeFormat>()
const clockFormatters = new Map<string, Intl.DateTimeFormat>()

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function zonedParts(date: Date, timeZone: string) {
  let formatter = partsFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
    partsFormatters.set(timeZone, formatter)
  }
  const parts = formatter.formatToParts(date)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  }
}

/** Offset of a zone from UTC at a given instant, in minutes. */
export function timeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - date.getTime()) / 60_000)
}

/** Wall-clock label to instant. Two passes resolve the hours around a DST change. */
export function localIsoToDate(iso: string, timeZone: string): Date {
  const [datePart, timePart = '00:00'] = iso.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)
  const guess = Date.UTC(year, month - 1, day, hour, minute || 0)
  const firstOffset = timeZoneOffsetMinutes(new Date(guess), timeZone)
  const candidate = guess - firstOffset * 60_000
  const secondOffset = timeZoneOffsetMinutes(new Date(candidate), timeZone)
  return new Date(secondOffset === firstOffset ? candidate : guess - secondOffset * 60_000)
}

/** "UTC+1", "UTC-5", "UTC+5:30". */
export function timeZoneOffsetLabel(timeZone: string, at: Date): string {
  const offset = timeZoneOffsetMinutes(at, timeZone)
  const hours = Math.floor(Math.abs(offset) / 60)
  const minutes = Math.abs(offset) % 60
  return `UTC${offset >= 0 ? '+' : '−'}${hours}${minutes ? `:${pad2(minutes)}` : ''}`
}

/** "Europe/Paris" to "Paris", "America/New_York" to "New York". */
export function timeZoneCity(timeZone: string): string {
  return (timeZone.split('/').pop() ?? timeZone).replace(/_/g, ' ')
}

export function hourOf(iso: string): number {
  return Number(iso.slice(11, 13))
}

export function dayOf(iso: string): string {
  return iso.slice(0, 10)
}

/** "14:00" */
export function clockLabel(iso: string): string {
  return iso.slice(11, 16) || '00:00'
}

function dayFormatter(options: Intl.DateTimeFormatOptions) {
  const formatter = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' })
  return (iso: string) => {
    const label = formatter.format(new Date(`${dayOf(iso)}T00:00:00Z`))
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
}

/** "Samedi 26 décembre" */
export const dayLongLabel = dayFormatter({ weekday: 'long', day: 'numeric', month: 'long' })
/** "Sam. 26 déc." */
export const dayShortLabel = dayFormatter({ weekday: 'short', day: 'numeric', month: 'short' })
/** "Sam. 26" */
export const dayTinyLabel = dayFormatter({ weekday: 'short', day: 'numeric' })

/** Days and hours to write under a narrow chart. The longer the period, the fewer the hours. */
export function timeAxis(times: string[]) {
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
export function relativeDayLabel(iso: string, timeZone: string, now: Date): string {
  const p = zonedParts(now, timeZone)
  const days = Math.round((Date.parse(dayOf(iso)) - Date.UTC(p.year, p.month - 1, p.day)) / 86_400_000)
  if (days === 0) return 'Aujourd’hui'
  if (days === 1) return 'Demain'
  return dayShortLabel(iso)
}

/** An instant as HH:MM in the given zone. */
export function formatClock(date: Date | null | undefined, timeZone: string): string {
  if (!date || Number.isNaN(date.getTime())) return NO_VALUE
  let formatter = clockFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })
    clockFormatters.set(timeZone, formatter)
  }
  return formatter.format(date)
}

/** An instant as "lun. 28 déc., 14:00" in the given zone. */
export function formatMoment(instant: number, timeZone: string): string {
  const date = new Date(instant)
  const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(date)
  return `${day}, ${formatClock(date, timeZone)}`
}

/** Index of the last instant that is not after `target` (0 when all are after). */
export function indexAtInstant(instants: number[], target: number): number {
  let index = 0
  for (let i = 0; i < instants.length && instants[i] <= target; i++) index = i
  return index
}

export function toInstants(times: string[], timeZone: string): number[] {
  return times.map((time) => localIsoToDate(time, timeZone).getTime())
}

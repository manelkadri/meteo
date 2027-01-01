/**
 * Open-Meteo returns wall-clock labels ("2026-12-26T14:00") without offset. Every function here
 * takes the IANA zone those labels belong to, so that daylight saving stays correct. What depends on the language is
 * in `format.ts`.
 */

const partsFormatters = new Map<string, Intl.DateTimeFormat>()

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** Calendar and clock of a zone at a given instant. */
export function zonedParts(date: Date, timeZone: string) {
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

/**
 * "Europe/Paris" to "Paris", "America/New_York" to "New York": English names. Zones at sea have no city, and
 * "Etc/GMT+3" means three hours behind: "UTC−3".
 */
export function timeZoneCity(timeZone: string): string {
  if (!timeZone.includes('/') || timeZone.startsWith('Etc/')) return timeZoneOffsetLabel(timeZone, new Date())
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

/** Index of the last instant that is not after `target` (0 when all are after). */
export function indexAtInstant(instants: number[], target: number): number {
  let index = 0
  for (let i = 0; i < instants.length && instants[i] <= target; i++) index = i
  return index
}

export function toInstants(times: string[], timeZone: string): number[] {
  return times.map((time) => localIsoToDate(time, timeZone).getTime())
}

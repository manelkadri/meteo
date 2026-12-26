export const DEFAULT_TIME_ZONE = 'Europe/Paris'

const numberFormatters = new Map<string, Intl.NumberFormat>()
const clockFormatters = new Map<string, Intl.DateTimeFormat>()
const partsFormatters = new Map<string, Intl.DateTimeFormat>()

export function fmt(value: number | null | undefined, digits = 0, fallback = '—'): string {
  if (value == null || !Number.isFinite(value)) return fallback
  const key = String(digits)
  let formatter = numberFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    numberFormatters.set(key, formatter)
  }
  return formatter.format(value)
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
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
  return formatter
}

function zonedParts(date: Date, timeZone: string) {
  const parts = partsFormatter(timeZone).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0'
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    dateStr: `${get('year')}-${get('month')}-${get('day')}`,
  }
}

/** Offset of an IANA time zone from UTC at a given instant, in minutes (handles DST). */
export function timeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - date.getTime()) / 60000)
}

/** Current wall-clock hour in the given IANA time zone, as the ISO-local format Open-Meteo returns. */
export function nowInTimeZone(timeZone: string = DEFAULT_TIME_ZONE): { isoHour: string; dateStr: string; hour: number } {
  const p = zonedParts(new Date(), timeZone)
  return { isoHour: `${p.dateStr}T${pad2(p.hour)}:00`, dateStr: p.dateStr, hour: p.hour }
}

/** Current wall-clock hour in Paris (kept for the default France view). */
export function parisNow(): { isoHour: string; dateStr: string; hour: number } {
  return nowInTimeZone(DEFAULT_TIME_ZONE)
}

/**
 * Convert an ISO-local wall time ("2026-12-26T14:00") in an IANA time zone to a real instant.
 * Uses two passes so DST transitions resolve to the correct offset.
 */
export function localIsoToDate(iso: string, timeZone: string = DEFAULT_TIME_ZONE): Date {
  const [datePart, timePart = '00:00'] = iso.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)
  const guess = Date.UTC(year, month - 1, day, hour, minute || 0)
  const offset1 = timeZoneOffsetMinutes(new Date(guess), timeZone)
  let candidate = guess - offset1 * 60000
  const offset2 = timeZoneOffsetMinutes(new Date(candidate), timeZone)
  if (offset2 !== offset1) candidate = guess - offset2 * 60000
  return new Date(candidate)
}

/** Format an instant as ISO-local ("YYYY-MM-DDTHH:MM") in an IANA time zone. */
export function dateToLocalIso(date: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const p = zonedParts(date, timeZone)
  return `${p.dateStr}T${pad2(p.hour)}:${pad2(p.minute)}`
}

/** Re-express an ISO-local wall time from one time zone in another (same instant). */
export function convertLocalIso(iso: string, fromTimeZone: string, toTimeZone: string): string {
  if (fromTimeZone === toTimeZone) return iso
  return dateToLocalIso(localIsoToDate(iso, fromTimeZone), toTimeZone)
}

/** Offset label such as "UTC+1" / "UTC−5" for the active instant and zone. */
export function timeZoneOffsetLabel(timeZone: string, at: Date = new Date()): string {
  const offset = timeZoneOffsetMinutes(at, timeZone)
  const sign = offset >= 0 ? '+' : '−'
  const abs = Math.abs(offset)
  const hours = Math.floor(abs / 60)
  const minutes = abs % 60
  return minutes === 0 ? `UTC${sign}${hours}` : `UTC${sign}${hours}:${pad2(minutes)}`
}

/** Short human label of an IANA zone: "Europe/Paris" → "Paris", "America/New_York" → "New York". */
export function timeZoneShortLabel(timeZone: string): string {
  const tail = timeZone.split('/').pop() ?? timeZone
  return tail.replace(/_/g, ' ')
}

export function parseLocalIso(iso: string): { year: number; month: number; day: number; hour: number } {
  const [datePart, timePart = '00:00'] = iso.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  return { year, month, day, hour: Number(timePart.slice(0, 2)) }
}

export function clockLabel(iso: string): string {
  const timePart = iso.split('T')[1] ?? '00:00'
  const hour = Number(timePart.slice(0, 2))
  const minute = timePart.slice(3, 5) || '00'
  return `${pad2(hour)}:${minute}`
}

export function hourLabel(iso: string): string {
  return `${pad2(parseLocalIso(iso).hour)} h`
}

function utcDateOf(iso: string): Date {
  const { year, month, day } = parseLocalIso(iso)
  return new Date(Date.UTC(year, month - 1, day))
}

export function dayLongLabel(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(utcDateOf(iso))
}

export function dayShortLabel(iso: string): string {
  const label = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(utcDateOf(iso))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function addDaysIso(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1, day + days))
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`
}

export function relativeDayLabel(iso: string, timeZone: string = DEFAULT_TIME_ZONE): string {
  const { dateStr: today } = nowInTimeZone(timeZone)
  const target = iso.slice(0, 10)
  if (target === today) return 'Aujourd’hui'
  if (target === addDaysIso(today, 1)) return 'Demain'
  return dayShortLabel(iso)
}

export function dayKey(iso: string): string {
  return iso.slice(0, 10)
}

export function cardinal(degrees: number | null | undefined): string {
  if (degrees == null || !Number.isFinite(degrees)) return '—'
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
  return dirs[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}

export function formatCoords(lng: number, lat: number): string {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'O'
  return `${fmt(Math.abs(lat), 4)}° ${ns} · ${fmt(Math.abs(lng), 4)}° ${ew}`
}

/** Format an instant as HH:MM in the given IANA time zone. */
export function formatSunClock(date: Date | null | undefined, timeZone: string = DEFAULT_TIME_ZONE): string {
  if (!date || Number.isNaN(date.getTime())) return '—'
  let formatter = clockFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    })
    clockFormatters.set(timeZone, formatter)
  }
  return formatter.format(date)
}

/** Format a fetch timestamp (e.g. "dernière actualisation") as HH:MM in the given time zone. */
export function timeLabelInZone(date: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  return formatSunClock(date, timeZone)
}

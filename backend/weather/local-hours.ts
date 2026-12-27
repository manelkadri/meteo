import 'server-only'

export const HOUR_MS = 3_600_000

/** Hours from midnight of the current day in a time zone, as instants and as wall-clock labels. */
export function localHours(timeZone: string, count: number, now = Date.now()) {
  // The Swedish format is the ISO one: "2026-12-27 14:00".
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  const label = (instant: number) => formatter.format(instant).replace(' ', 'T')

  let start = Math.floor(now / HOUR_MS) * HOUR_MS
  const today = label(start).slice(0, 10)
  while (label(start - HOUR_MS).startsWith(today)) start -= HOUR_MS

  const instants = Array.from({ length: count }, (_, index) => start + index * HOUR_MS)
  return { instants, labels: instants.map(label) }
}

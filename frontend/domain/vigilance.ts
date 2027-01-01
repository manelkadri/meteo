import type { BBox } from '@/shared/grid'
import { HAZARDS, type Hazard, type Vigilance, type VigilanceLevel, type WorldWarnings } from '@/shared/vigilance'
import { FRANCE } from './countries'
import { boxOf, contains, isInBox } from './geometry'
import { HOUR_MS } from './satellite'
import { zonedParts } from './time'

/** Lowest level that is notified and drawn on the map. Yellow covers half of a country for most of the year. */
export const ALERT_LEVEL = 3

export const isAlert = ({ level }: { level: VigilanceLevel }) => level >= ALERT_LEVEL

/** Time zone of the French bulletins. */
const FRENCH_TIME_ZONE = 'Europe/Paris'

/** The hours of a warning are those of Paris in France, and elsewhere those of the time bar. */
export const timeZoneOf = (country: string, shown: string) => (country === FRANCE ? FRENCH_TIME_ZONE : shown)

/** A service that gives no end still lists its warning: it is drawn for this long after it was read. */
const OPEN_ENDED_MS = 12 * HOUR_MS

/** An outline that warnings are issued for. Those of one source share it. */
export interface Zone {
  polygons: GeoJSON.Position[][][]
  box: BBox
}

const toZone = (polygons: GeoJSON.Position[][][]): Zone => ({ polygons, box: boxOf(polygons) })

/** A warning, whoever issued it. */
export interface Warning {
  country: string
  hazard: Hazard
  title?: string
  level: VigilanceLevel
  /** Instants in epoch milliseconds. */
  from: number
  to: number
  /** True when the service gives no end: `to` must not be written. */
  openEnded: boolean
  /** Names of the places. `cut` when there are more. */
  areas: string[]
  cut: boolean
  zones: Zone[]
}

export interface Department {
  code: string
  name: string
  zone: Zone
}

type DepartmentFeature = GeoJSON.Feature<GeoJSON.MultiPolygon, { code: string; name: string }>

export const toDepartments = ({ features }: { features: DepartmentFeature[] }): Department[] =>
  features.map(({ properties, geometry }) => ({ ...properties, zone: toZone(geometry.coordinates) }))

export function frenchWarnings({ warnings }: Vigilance, departments: Department[]): Warning[] {
  const byCode = new Map(departments.map((department) => [department.code, department]))
  return warnings.flatMap(({ department: code, ...warning }) => {
    const department = byCode.get(code)
    if (!department) return []
    const { name, zone } = department
    return [{ ...warning, country: FRANCE, openEnded: false, areas: [name], cut: false, zones: [zone] }]
  })
}

export function worldWarnings({ readAt, zones, warnings }: WorldWarnings): Warning[] {
  const shared = zones.map(toZone)
  return warnings.map((warning) => ({
    ...warning,
    to: warning.to ?? readAt + OPEN_ENDED_MS,
    openEnded: warning.to === null,
    cut: warning.cut ?? false,
    zones: warning.zones.map((index) => shared[index]),
  }))
}

const isInside = ({ box, polygons }: Zone, lng: number, lat: number) =>
  isInBox(box, lng, lat) && contains(polygons, lng, lat)

/** Undefined at sea and abroad. */
export const departmentAt = (departments: Department[], lng: number, lat: number) =>
  departments.find(({ zone }) => isInside(zone, lng, lat))

/** Warnings of each outline. */
export type WarningMap = Map<Zone, Warning[]>

export function mapWarnings(warnings: Warning[]): WarningMap {
  const map: WarningMap = new Map()
  for (const warning of warnings) {
    for (const zone of warning.zones) {
      const others = map.get(zone)
      if (others) others.push(warning)
      else map.set(zone, [warning])
    }
  }
  return map
}

/** Every warning of a place. Zones can overlap, and one warning can have several. */
export function warningsAt(map: WarningMap, lng: number, lat: number): Warning[] {
  // The world repeats itself on the map, beyond 180 degrees.
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
  const found = new Set<Warning>()
  for (const [zone, warnings] of map) {
    if (isInside(zone, wrapped, lat)) warnings.forEach((warning) => found.add(warning))
  }
  return [...found]
}

/** « Tempête hivernale, dénommée "Eric" », « Tempête hivernale "Eric" », « la tempête 'Nils' », « la dépression baptisée 'AUSTEN' », « la tempête Ana ». */
const STORM_NAMES = [
  /(?:nommée?|baptisée?|appelée?|[Tt]empête|[Oo]uragan|[Cc]yclone|[Dd]épression)(?:\s+\p{Ll}+)?\s+["'«“‘]\s*(\p{Lu}[^"'»”’]{1,30}?)\s*["'»”’]/u,
  /(?:nommée?|baptisée?|appelée?|[Tt]empête|[Oo]uragan|[Cc]yclone)\s+(\p{Lu}\p{Ll}[\p{L}-]+)/u,
]

/** Name of the storm that a French bulletin speaks of. It is only given inside the text. */
export function stormIn(summary: string[]): string | null {
  const text = summary.join('\n')
  const name = STORM_NAMES.map((pattern) => text.match(pattern)?.[1]).find(Boolean)
  // Some bulletins shout it: "AUSTEN".
  return name?.toLowerCase().replace(/(?<!\p{L})\p{L}/gu, (letter) => letter.toUpperCase()) ?? null
}

/** Midnight that follows an instant. */
function endOfDay(instant: number, timeZone: string): number {
  const { hour, minute, second } = zonedParts(new Date(instant), timeZone)
  return instant + 24 * HOUR_MS - ((hour * 60 + minute) * 60 + second) * 1000
}

type Concerns = (warning: Pick<Warning, 'country' | 'from' | 'to'>) => boolean

/**
 * True for what is in force at an instant, or will be before the end of the day. The official French map also gives
 * each department the colour of its day: a red warning for the evening must be seen in the morning.
 */
export function concernedBy(instant: number, timeZone: string): Concerns {
  const evening = endOfDay(instant, timeZone)
  const frenchEvening = endOfDay(instant, FRENCH_TIME_ZONE)
  return ({ country, from, to }) => to > instant && from < (country === FRANCE ? frenchEvening : evening)
}

/** True when a warning shown at the selected hour only starts later. */
export const startsLater = ({ from }: { from: number }, instant: number) => from >= instant + HOUR_MS

/** Two warnings of the same hazard are the same news. Those that we cannot name are told apart by their own words. */
const subjectOf = ({ hazard, title }: Pick<Warning, 'hazard' | 'title'>) => `${hazard} ${title ?? ''}`

const byGravity = (a: Warning, b: Warning) =>
  b.level - a.level || HAZARDS.indexOf(a.hazard) - HAZARDS.indexOf(b.hazard) || a.from - b.from

/** One warning for each hazard, the worst first. */
export function worstOfEach(warnings: Warning[]): Warning[] {
  const sorted = warnings.toSorted(byGravity)
  return sorted.filter((warning, index) => sorted.findIndex((other) => subjectOf(other) === subjectOf(warning)) === index)
}

/** What is not over, the worst first. */
export const warningsAhead = (warnings: Warning[], now: number): Warning[] =>
  warnings.filter(({ to }) => to > now).toSorted((a, b) => b.level - a.level || a.from - b.from)

/** False after the evening of the next day: the French bulletin says nothing of it. */
export const coversHour = (vigilance: Vigilance, instant: number) =>
  concernedBy(instant, FRENCH_TIME_ZONE)({ ...vigilance, country: FRANCE })

type ZoneFeature = GeoJSON.Feature<GeoJSON.MultiPolygon, { level: VigilanceLevel; country: string }>

export type Zones = GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, ZoneFeature['properties']>

/** Zones in orange and in red for the selected hour, ready to be drawn, each at its highest level. */
export function alertZones(map: WarningMap, concerns: Concerns): Zones {
  const features: ZoneFeature[] = []
  for (const [{ polygons, box }, warnings] of map) {
    let level: VigilanceLevel | null = null
    for (const warning of warnings) {
      if (isAlert(warning) && (level === null || warning.level > level) && concerns(warning)) level = warning.level
    }
    if (level === null) continue
    features.push({
      type: 'Feature',
      bbox: [box.west, box.south, box.east, box.north],
      geometry: { type: 'MultiPolygon', coordinates: polygons },
      properties: { level, country: warnings[0].country },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** Zones that are on screen. The map can go beyond 180 degrees, where the world starts again. */
export function zonesWithin({ features }: Zones, bounds: BBox): ZoneFeature[] {
  return features.filter(({ bbox }) => {
    const [west, south, east, north] = bbox as [number, number, number, number]
    if (south > bounds.north || north < bounds.south) return false
    return [-360, 0, 360].some((turn) => west + turn <= bounds.east && east + turn >= bounds.west)
  })
}

/** One notification: a hazard at one level, and where. */
export interface Alert extends Pick<Warning, 'country' | 'hazard' | 'title' | 'level' | 'openEnded' | 'cut'> {
  areas: string[]
  /** From the first place concerned to the last one. */
  from: number
  to: number
}

/** Alerts of a country that are not over, the worst first. A zone counts once for each hazard, at its highest level. */
export function alertsAhead(warnings: Warning[], now: number): Alert[] {
  const ahead = warnings.filter((warning) => isAlert(warning) && warning.to > now)
  const highest = new Map<Zone, Map<string, VigilanceLevel>>()
  for (const warning of ahead) {
    for (const zone of warning.zones) {
      const levels = highest.get(zone) ?? new Map<string, VigilanceLevel>()
      highest.set(zone, levels)
      const subject = subjectOf(warning)
      if (warning.level > (levels.get(subject) ?? 0)) levels.set(subject, warning.level)
    }
  }

  const alerts = new Map<string, Alert & { names: Set<string> }>()
  for (const warning of ahead) {
    const { country, hazard, title, level, from, to, openEnded, cut, areas, zones } = warning
    const subject = subjectOf(warning)
    if (zones.length > 0 && zones.every((zone) => highest.get(zone)!.get(subject)! > level)) continue
    const key = `${subject} ${level}`
    const alert = alerts.get(key)
    if (!alert) {
      alerts.set(key, { country, hazard, title, level, from, to, openEnded, cut, areas, names: new Set(areas) })
      continue
    }
    areas.forEach((name) => alert.names.add(name))
    alert.from = Math.min(alert.from, from)
    alert.to = Math.max(alert.to, to)
    alert.openEnded ||= openEnded
    alert.cut ||= cut
  }
  return [...alerts.values()]
    .map(({ names, ...alert }) => ({ ...alert, areas: [...names].toSorted((a, b) => a.localeCompare(b)) }))
    .toSorted((a, b) => b.level - a.level || b.areas.length - a.areas.length)
}

/** Number of places that will reach yellow, and no more. */
export function countYellow(warnings: Warning[], now: number): number {
  const ahead = warnings.filter(({ to }) => to > now)
  const alerted = new Set(ahead.filter(isAlert).flatMap(({ areas }) => areas))
  return new Set(ahead.flatMap(({ areas }) => areas).filter((name) => !alerted.has(name))).size
}

/** Alerts of one country in a few words. */
export interface CountryAlerts {
  country: string
  /** One for each hazard, the worst first. */
  alerts: Warning[]
}

/** Countries that have alerts ahead. */
export function countriesAhead(warnings: Warning[], now: number): CountryAlerts[] {
  const countries = new Map<string, Warning[]>()
  for (const warning of warnings) {
    if (!isAlert(warning) || warning.to <= now) continue
    const others = countries.get(warning.country)
    if (others) others.push(warning)
    else countries.set(warning.country, [warning])
  }
  return [...countries].map(([country, found]) => ({ country, alerts: worstOfEach(found) }))
}

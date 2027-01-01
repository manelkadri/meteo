import 'server-only'
import { ApiError } from '@/shared/errors'
import type { LanguageId } from '@/shared/language'
import type { VigilanceLevel, WeatherService, WorldLevels, WorldWarning, WorldWarnings } from '@/shared/vigilance'
import { MemoryCache } from '../cache/memory-cache'
import { polygonsOf, simplifyPolygons } from '../geometry/simplify'
import { fetchJson } from '../http/fetch-json'
import { hazardOf, wordsOf } from './world-hazards'

/**
 * Severe Weather Information Centre of the World Meteorological Organization. It gathers the official warnings of the
 * weather services, with their outlines. Free to re-use, as long as the service that issued a warning is named.
 */
const SITE = 'https://severeweather.wmo.int'

export const WORLD_TTL_SECONDS = 10 * 60
/** Old warnings are better than none: the interface always says when they were read. */
const STALE_MS = 3 * 60 * 60 * 1000
const SERVICES_TTL_MS = 24 * 60 * 60 * 1000

const cache = new MemoryCache<WorldWarnings>(WORLD_TTL_SECONDS * 1000, 2, STALE_MS)
const services = new MemoryCache<Record<string, WeatherService>>(SERVICES_TTL_MS, 1, 7 * SERVICES_TTL_MS)

/** Beyond this number of outlines, they get coarser: a hosted function cannot send more than a few megabytes. */
const MANY_FEATURES = 1500

/** Names kept for one warning. Germany alone can list eight hundred towns. */
const MAX_AREAS = 40
const MAX_AREA_LETTERS = 60

interface RawWarning {
  /** Path of the original message. It starts with the source, such as "es-aemet-es". */
  capurl: string
  event: string | null
  /** Severity: 2 moderate, 3 severe, 4 extreme. The European services give them to yellow, orange and red. */
  s: number
  /** Urgency. 1 is for what is over. */
  u: number
  sent: string
  onset: string | null
  effective: string | null
  expires: string | null
  areadesc: string | null
}

interface SourceName {
  code: string
  name: string
}

interface RawSources {
  sources: {
    source: { sourceId: string; byLanguage: SourceName[]; metLink?: string; capAlertFeedStatus?: string }
  }[]
}

/** Sources whose first letters are not the code of their country. */
const COUNTRIES: Record<string, string> = { 'uk-metoffice-en': 'GB', 'uk-bviddm-en': 'VG' }

const countryOf = (source: string) => COUNTRIES[source] ?? source.slice(0, 2).toUpperCase()

/** "Spain: Agencia Estatal de Meteorología" gives the name without the country. */
const withoutCountry = (name: string) => name.slice(name.indexOf(':') + 1).trim()

/** Name of a service in a language. English is the next best, then whatever the service gives. */
function nameOfService(names: SourceName[]): WeatherService['name'] {
  const nameIn = (language: LanguageId) =>
    [language, 'en', names[0]?.code]
      .map((code) => withoutCountry(names.find((name) => name.code === code)?.name ?? ''))
      .find(Boolean)
  const [fr, en] = [nameIn('fr'), nameIn('en')]
  return fr && en ? { fr, en } : null
}

const safeLink = (link: string | undefined) => (link && /^https?:\/\//.test(link) ? link : null)

const loadServices = () =>
  services.getOrLoad('all', async () => {
    const { sources } = await fetchJson<RawSources>(`${SITE}/v2/json/sources.json`, { timeoutMs: 10_000 })
    const found: Record<string, WeatherService> = {}
    for (const { source } of sources) {
      if (source.capAlertFeedStatus !== 'operating') continue
      // The first source of a country is its weather service.
      found[countryOf(source.sourceId)] ??= {
        name: nameOfService(source.byLanguage),
        link: safeLink(source.metLink),
      }
    }
    return found
  })

/** Warnings on land, without France: Météo-France gives its own by department and by hour. */
function requestFor(levels: WorldLevels, now: Date): string {
  const severity = levels === 'yellow' ? 's = 2' : 's IN (3, 4)'
  const query = new URLSearchParams({
    service: 'WFS',
    version: '1.1.0',
    request: 'GetFeature',
    typeName: 'local_postgis:postgis_geojsons',
    outputFormat: 'json',
    propertyName: 'wkb_geometry,capurl,event,s,u,sent,onset,effective,expires,areadesc',
    cql_filter: [
      severity,
      "marine = '0'",
      "row_type <> 'BOUNDARY'",
      "capurl NOT LIKE 'fr-%'",
      `(expires IS NULL OR expires AFTER ${now.toISOString().slice(0, 19)}Z)`,
    ].join(' AND '),
  })
  return `${SITE}/f/wfs?${query}`
}

/** "Meta (Puerto Gaitán, Puerto López), Tolima (Natagaima)" keeps the regions only: the towns would fill the list. */
function areasOf(text: string): { areas: string[]; cut?: true } {
  const separator = text.includes(';') ? ';' : /\)\s*,/.test(text) ? ',' : null
  const regions = separator === ',' ? text.replace(/\([^)]*\)/g, '') : text
  const names = separator ? regions.split(separator) : [regions]
  const areas = [...new Set(names.map((name) => name.trim().replace(/\.$/, '')).filter(Boolean))].map((name) =>
    name.length > MAX_AREA_LETTERS ? `${name.slice(0, MAX_AREA_LETTERS).trimEnd()}…` : name,
  )
  return areas.length > MAX_AREAS ? { areas: areas.slice(0, MAX_AREAS), cut: true } : { areas }
}

const isLevel = (severity: number): severity is VigilanceLevel => severity >= 2 && severity <= 4

function toWarning(raw: RawWarning): Omit<WorldWarning, 'zones'> | null {
  const event = wordsOf(raw.event)
  // A few services also publish the end of a danger, as a green warning.
  if (!isLevel(raw.s) || raw.u === 1 || /\bgreen\b/i.test(event)) return null
  const hazard = hazardOf(event)
  return {
    country: countryOf(raw.capurl.split('/')[0]),
    hazard,
    ...(hazard === 'other' && event && { title: event }),
    level: raw.s,
    from: Date.parse(raw.onset ?? raw.effective ?? raw.sent),
    to: raw.expires ? Date.parse(raw.expires) : null,
    ...areasOf(raw.areadesc ?? ''),
  }
}

function gather(features: GeoJSON.Feature<GeoJSON.Geometry | null, RawWarning>[]): Pick<WorldWarnings, 'zones' | 'warnings'> {
  const zones = new Map<string, { index: number; polygons: GeoJSON.Position[][][] }>()
  const warnings = new Map<string, WorldWarning>()
  const coarseness = Math.max(1, features.length / MANY_FEATURES)
  for (const { geometry, properties } of features) {
    const raw = toWarning(properties)
    if (!raw) continue
    // One warning comes once for each of its zones.
    const key = JSON.stringify(raw)
    const warning = warnings.get(key) ?? { ...raw, zones: [] }
    warnings.set(key, warning)

    const polygons = simplifyPolygons(polygonsOf(geometry), coarseness)
    if (polygons.length === 0) continue
    const shape = JSON.stringify(polygons)
    const zone = zones.get(shape) ?? { index: zones.size, polygons }
    zones.set(shape, zone)
    if (!warning.zones.includes(zone.index)) warning.zones.push(zone.index)
  }
  return { zones: [...zones.values()].map(({ polygons }) => polygons), warnings: [...warnings.values()] }
}

/** Warnings in force or to come, everywhere but in France. */
export function getWorldWarnings(levels: WorldLevels): Promise<WorldWarnings> {
  return cache.getOrLoad(levels, async () => {
    const now = new Date()
    const [known, answer] = await Promise.all([
      loadServices(),
      fetchJson<GeoJSON.FeatureCollection<GeoJSON.Geometry | null, RawWarning>>(requestFor(levels, now), {
        timeoutMs: 40_000,
      }),
    ])
    if (!Array.isArray(answer.features)) throw new ApiError('parse', 'Alertes mondiales illisibles.')
    const { zones, warnings } = gather(answer.features)
    // A few countries send warnings without being in the list of the sources.
    const unlisted = warnings.filter(({ country }) => !known[country]).map(({ country }) => country)
    const all = { ...known, ...Object.fromEntries(unlisted.map((country) => [country, { name: null, link: null }])) }
    return { readAt: now.getTime(), services: all, zones, warnings }
  })
}

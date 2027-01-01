import 'server-only'
import type { Locality } from '@/shared/forecast'
import type { LanguageId } from '@/shared/language'
import { MemoryCache } from '../cache/memory-cache'
import { fetchJson } from '../http/fetch-json'

export const REVERSE_TTL_SECONDS = 24 * 60 * 60

const cache = new MemoryCache<Locality | null>(REVERSE_TTL_SECONDS * 1000, 500)

interface RawCommune {
  nom: string
  departement?: { nom: string }
  region?: { nom: string }
}

async function findCommune(lat: number, lng: number): Promise<Locality | null> {
  const query = new URLSearchParams({ lat: lat.toFixed(5), lon: lng.toFixed(5), fields: 'nom,departement,region' })
  const [commune] = await fetchJson<RawCommune[]>(`https://geo.api.gouv.fr/communes?${query}`, { timeoutMs: 8_000 })
  if (!commune) return null
  return { name: commune.nom, department: commune.departement?.nom, region: commune.region?.nom, country: 'FR' }
}

async function findAbroad(lat: number, lng: number, language: LanguageId): Promise<Locality | null> {
  const query = new URLSearchParams({
    format: 'jsonv2',
    lat: lat.toFixed(5),
    lon: lng.toFixed(5),
    zoom: '10',
    addressdetails: '1',
    'accept-language': language,
  })
  const raw = await fetchJson<{ name?: string; address?: Record<string, string | undefined> }>(
    `https://nominatim.openstreetmap.org/reverse?${query}`,
    // Nominatim refuses requests without an identifiable client.
    { timeoutMs: 8_000, headers: { 'User-Agent': 'weather-map-webapp/1.0' } },
  )
  const address = raw.address ?? {}
  const name = address.city ?? address.town ?? address.village ?? address.municipality ?? address.county ?? raw.name
  if (!name) return null
  return {
    name,
    department: address.county ?? address.state,
    region: address.country,
    country: address.country_code?.toUpperCase(),
  }
}

/** Name of the place under a point: French API first, OpenStreetMap elsewhere. Null at sea. */
export function getLocality(lat: number, lng: number, language: LanguageId): Promise<Locality | null> {
  return cache.getOrLoad(`${language},${lat.toFixed(4)},${lng.toFixed(4)}`, async () => {
    const commune = await findCommune(lat, lng).catch(() => null)
    return commune ?? findAbroad(lat, lng, language)
  })
}

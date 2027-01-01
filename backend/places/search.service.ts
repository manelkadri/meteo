import 'server-only'
import type { Place, PlaceName } from '@/shared/forecast'
import type { LanguageId } from '@/shared/language'
import { MemoryCache } from '../cache/memory-cache'
import { callOpenMeteo } from '../weather/open-meteo'

export const SEARCH_TTL_SECONDS = 24 * 60 * 60

interface RawPlace {
  id: number
  name: string
  latitude: number
  longitude: number
  admin1?: string
  admin2?: string
  country?: string
  country_code?: string
  timezone?: string
}

const cache = new MemoryCache<Place[]>(SEARCH_TTL_SECONDS * 1000, 500)
const names = new MemoryCache<PlaceName>(SEARCH_TTL_SECONDS * 1000, 500)

function areaLabel(place: RawPlace): string {
  const parts = [place.admin2, place.admin1]
  if (place.country_code !== 'FR') parts.push(place.country)
  return [...new Set(parts.filter(Boolean))].join(', ')
}

/** Name of a place that is already known, in another language: London for Londres. */
export function getPlaceName(id: number, language: LanguageId): Promise<PlaceName> {
  return names.getOrLoad(`${language},${id}`, async () => {
    const { name } = await callOpenMeteo<RawPlace>('place', { id, language, format: 'json' })
    return { name }
  })
}

export function searchPlaces(query: string, language: LanguageId): Promise<Place[]> {
  return cache.getOrLoad(`${language},${query.toLocaleLowerCase('fr')}`, async () => {
    const raw = await callOpenMeteo<{ results?: RawPlace[] }>('geocoding', {
      name: query,
      count: 7,
      language,
      format: 'json',
    })
    return (raw.results ?? []).map((place) => ({
      id: place.id,
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
      area: areaLabel(place),
      timeZone: place.timezone,
    }))
  })
}

import { toCountries } from '@/frontend/domain/countries'
import { toDepartments } from '@/frontend/domain/vigilance'
import type {
  AirForecast,
  FloodForecast,
  GridForecast,
  GridGroup,
  Locality,
  ModelChoice,
  ModelsForecast,
  Place,
  PlaceName,
  PointForecast,
  SeaForecast,
} from '@/shared/forecast'
import { ApiError, type ApiErrorBody } from '@/shared/errors'
import type { GridArea } from '@/shared/grid'
import type { LanguageId } from '@/shared/language'
import type { Vigilance, WorldLevels, WorldWarnings } from '@/shared/vigilance'

/** The only place where the interface talks to the server. */

async function getJson<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const query = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
  let response: Response
  try {
    response = await fetch(query.size > 0 ? `${path}?${query}` : path)
  } catch {
    throw new ApiError('offline', 'Connexion au serveur impossible.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const error = (body as ApiErrorBody | null)?.error
    throw new ApiError(error?.kind ?? 'http', error?.message ?? `Le serveur a répondu par une erreur (${response.status}).`)
  }
  return body as T
}

export interface Coordinates {
  lat: number
  lng: number
}

/** Same precision as the cache of the server, about ten metres. */
function at({ lat, lng }: Coordinates) {
  return { lat: lat.toFixed(4), lng: lng.toFixed(4) }
}

export const api = {
  grid: ({ bounds, level, timeZone }: GridArea, group: GridGroup, model: ModelChoice) =>
    getJson<GridForecast>('/api/forecast/grid', { ...bounds, level, timeZone, group, model }),
  point: (position: Coordinates, model: ModelChoice) =>
    getJson<PointForecast>('/api/forecast/point', { ...at(position), model }),
  models: (position: Coordinates) => getJson<ModelsForecast>('/api/forecast/models', at(position)),
  airQuality: (position: Coordinates) => getJson<AirForecast>('/api/air-quality', at(position)),
  /** Null away from the sea. */
  sea: (position: Coordinates) => getJson<SeaForecast | null>('/api/sea', at(position)),
  flood: (position: Coordinates) => getJson<FloodForecast>('/api/flood', at(position)),
  vigilance: () => getJson<Vigilance>('/api/vigilance'),
  worldWarnings: (level: WorldLevels) => getJson<WorldWarnings>('/api/vigilance/world', { level }),
  /** Two files of the application. */
  departments: () => getJson<Parameters<typeof toDepartments>[0]>('/geo/departements.geojson').then(toDepartments),
  countries: () => getJson<Parameters<typeof toCountries>[0]>('/geo/pays.geojson').then(toCountries),
  locality: (position: Coordinates, language: LanguageId) =>
    getJson<Locality | null>('/api/places/reverse', { ...at(position), language }),
  placeName: (id: number, language: LanguageId) => getJson<PlaceName>('/api/places/name', { id, language }),
  searchPlaces: (query: string, language: LanguageId) => getJson<Place[]>('/api/places/search', { q: query, language }),
}

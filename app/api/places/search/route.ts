import { jsonRoute } from '@/backend/http/json-route'
import { SEARCH_TTL_SECONDS, searchPlaces } from '@/backend/places/search.service'

export const GET = jsonRoute(SEARCH_TTL_SECONDS, (query) => searchPlaces(query.text('q', 2, 80), query.language()))

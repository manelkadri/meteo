import { jsonRoute } from '@/backend/http/json-route'
import { SEARCH_TTL_SECONDS, getPlaceName } from '@/backend/places/search.service'

export const GET = jsonRoute(SEARCH_TTL_SECONDS, (query) => getPlaceName(query.integer('id', 1, 2 ** 31), query.language()))

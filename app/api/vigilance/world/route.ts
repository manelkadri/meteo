import { jsonRoute } from '@/backend/http/json-route'
import { WORLD_TTL_SECONDS, getWorldWarnings } from '@/backend/weather/world-warnings.service'
import { WORLD_LEVELS } from '@/shared/vigilance'

export const GET = jsonRoute(WORLD_TTL_SECONDS, (query) => getWorldWarnings(query.choice('level', WORLD_LEVELS, 'alerts')))

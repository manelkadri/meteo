import { jsonRoute } from '@/backend/http/json-route'
import { VIGILANCE_TTL_SECONDS, getVigilance } from '@/backend/weather/vigilance.service'

export const GET = jsonRoute(VIGILANCE_TTL_SECONDS, getVigilance)

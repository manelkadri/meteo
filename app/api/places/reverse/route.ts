import { jsonRoute } from '@/backend/http/json-route'
import { REVERSE_TTL_SECONDS, getLocality } from '@/backend/places/reverse.service'

export const GET = jsonRoute(REVERSE_TTL_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getLocality(lat, lng, query.language())
})

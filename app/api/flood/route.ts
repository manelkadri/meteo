import { jsonRoute } from '@/backend/http/json-route'
import { FLOOD_TTL_SECONDS, getFloodForecast } from '@/backend/weather/environment.service'

export const GET = jsonRoute(FLOOD_TTL_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getFloodForecast(lat, lng)
})

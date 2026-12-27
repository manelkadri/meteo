import { jsonRoute } from '@/backend/http/json-route'
import { AIR_TTL_SECONDS, getAirForecast } from '@/backend/weather/environment.service'

export const GET = jsonRoute(AIR_TTL_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getAirForecast(lat, lng)
})

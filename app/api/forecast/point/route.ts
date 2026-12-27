import { jsonRoute } from '@/backend/http/json-route'
import { POINT_TTL_SECONDS, getPointForecast } from '@/backend/weather/point.service'

export const GET = jsonRoute(POINT_TTL_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getPointForecast(lat, lng)
})

import { FORECAST_SHARED_SECONDS, jsonRoute } from '@/backend/http/json-route'
import { getPointForecast } from '@/backend/weather/point.service'

export const GET = jsonRoute(FORECAST_SHARED_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getPointForecast(lat, lng)
})

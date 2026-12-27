import { FORECAST_SHARED_SECONDS, jsonRoute } from '@/backend/http/json-route'
import { getAirForecast } from '@/backend/weather/environment.service'

export const GET = jsonRoute(FORECAST_SHARED_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getAirForecast(lat, lng)
})

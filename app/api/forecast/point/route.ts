import { FORECAST_SHARED_SECONDS, jsonRoute } from '@/backend/http/json-route'
import { getPointForecast } from '@/backend/weather/point.service'
import { AUTO_MODEL, MODEL_CHOICES } from '@/shared/forecast'

export const GET = jsonRoute(FORECAST_SHARED_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getPointForecast(lat, lng, query.choice('model', MODEL_CHOICES, AUTO_MODEL))
})

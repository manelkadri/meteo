import { jsonRoute } from '@/backend/http/json-route'
import { MODELS_TTL_SECONDS, getModelsForecast } from '@/backend/weather/models.service'

export const GET = jsonRoute(MODELS_TTL_SECONDS, (query) => {
  const { lat, lng } = query.coordinates()
  return getModelsForecast(lat, lng)
})

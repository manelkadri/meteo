import { FORECAST_SHARED_SECONDS, jsonRoute } from '@/backend/http/json-route'
import { getGridForecast } from '@/backend/weather/grid.service'
import { ApiError } from '@/shared/errors'
import { AUTO_MODEL, GRID_GROUPS, MODEL_CHOICES, type GridGroup } from '@/shared/forecast'
import { MAX_LEVEL, isValidArea } from '@/shared/grid'

export const GET = jsonRoute(FORECAST_SHARED_SECONDS, (query) => {
  const area = {
    bounds: {
      west: query.number('west', -180, 180),
      south: query.number('south', -90, 90),
      east: query.number('east', -180, 180),
      north: query.number('north', -90, 90),
    },
    level: query.integer('level', 0, MAX_LEVEL),
    timeZone: query.timeZone('timeZone'),
  }
  if (!isValidArea(area)) throw new ApiError('invalid', 'Zone demandée invalide.')
  return getGridForecast(area, {
    group: query.choice('group', Object.keys(GRID_GROUPS) as GridGroup[], 'base'),
    model: query.choice('model', MODEL_CHOICES, AUTO_MODEL),
  })
})

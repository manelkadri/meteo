import { jsonRoute } from '@/backend/http/json-route'
import { GRID_TTL_SECONDS, getGridForecast } from '@/backend/weather/grid.service'
import { ApiError } from '@/shared/errors'
import { MAX_GRID_CELLS, MAX_GRID_COLS, MAX_GRID_ROWS, MIN_GRID_SIDE } from '@/shared/grid'

export const GET = jsonRoute(GRID_TTL_SECONDS, (query) => {
  const bounds = {
    west: query.number('west', -180, 180),
    south: query.number('south', -85, 85),
    east: query.number('east', -180, 180),
    north: query.number('north', -85, 85),
  }
  const cols = query.integer('cols', MIN_GRID_SIDE, MAX_GRID_COLS)
  const rows = query.integer('rows', MIN_GRID_SIDE, MAX_GRID_ROWS)
  if (bounds.east <= bounds.west || bounds.north <= bounds.south || cols * rows > MAX_GRID_CELLS) {
    throw new ApiError('invalid', 'Zone demandée invalide.')
  }
  return getGridForecast({ bounds, cols, rows, timeZone: query.timeZone('timeZone') })
})

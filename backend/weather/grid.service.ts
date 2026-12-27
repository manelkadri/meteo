import 'server-only'
import { ApiError } from '@/shared/errors'
import { FORECAST_DAYS, GRID_VARIABLES, type GridForecast, type GridVariable, type HourlySeries } from '@/shared/forecast'
import type { GridArea } from '@/shared/grid'
import { MemoryCache } from '../cache/memory-cache'
import { callOpenMeteo, toSeries, toTimes, type RawLocation } from './open-meteo'

export const GRID_TTL_SECONDS = 25 * 60

const cache = new MemoryCache<GridForecast>(GRID_TTL_SECONDS * 1000, 64)

async function loadGrid({ bounds, cols, rows, timeZone }: GridArea): Promise<GridForecast> {
  const cells = cols * rows
  const latitudes: string[] = []
  const longitudes: string[] = []
  for (let row = 0; row < rows; row++) {
    const lat = bounds.north + ((bounds.south - bounds.north) * row) / (rows - 1)
    for (let col = 0; col < cols; col++) {
      const lng = bounds.west + ((bounds.east - bounds.west) * col) / (cols - 1)
      latitudes.push(lat.toFixed(4))
      longitudes.push(lng.toFixed(4))
    }
  }

  const locations = await callOpenMeteo<RawLocation[]>(
    'forecast',
    {
      latitude: latitudes.join(','),
      longitude: longitudes.join(','),
      hourly: GRID_VARIABLES.join(','),
      forecast_days: FORECAST_DAYS,
      timezone: timeZone,
      wind_speed_unit: 'kmh',
    },
    25_000,
  )
  if (!Array.isArray(locations) || locations.length !== cells) {
    throw new ApiError('parse', 'Grille météo incomplète.')
  }

  const times = toTimes(locations[0].hourly)
  if (times.length === 0) throw new ApiError('parse', 'Aucune échéance renvoyée par la source.')

  const values = {} as Record<GridVariable, HourlySeries>
  for (const variable of GRID_VARIABLES) {
    const field: HourlySeries = new Array(times.length * cells).fill(null)
    locations.forEach((location, cell) => {
      toSeries(location.hourly[variable]).forEach((value, time) => {
        field[time * cells + cell] = value
      })
    })
    values[variable] = field
  }
  if (values.temperature_2m.every((value) => value === null)) {
    throw new ApiError('unavailable', 'Aucune donnée météo disponible pour cette zone.')
  }

  return { bounds, cols, rows, timeZone, times, values, fetchedAt: Date.now() }
}

/** Forecast over a zone. All points travel in a single upstream request. */
export function getGridForecast(request: GridArea): Promise<GridForecast> {
  const { bounds, cols, rows, timeZone } = request
  const key = [bounds.west, bounds.south, bounds.east, bounds.north, cols, rows, timeZone].join('|')
  return cache.getOrLoad(key, () => loadGrid(request))
}

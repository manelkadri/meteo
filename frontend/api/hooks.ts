'use client'

import { useCallback } from 'react'
import useSWR, { useSWRConfig, type SWRConfiguration } from 'swr'
import { toWeatherGrid, type WeatherGrid } from '@/frontend/domain/grid'
import type { GridGroup, ModelChoice } from '@/shared/forecast'
import type { GridArea } from '@/shared/grid'
import { api, type Coordinates } from './client'

const REFRESH_MS = 30 * 60_000

/** Forecasts change a few times a day: no refetch on focus, a slow refresh, no hammering on errors. */
const OPTIONS: SWRConfiguration = {
  revalidateOnFocus: false,
  shouldRetryOnError: false,
  dedupingInterval: 10 * 60_000,
  refreshInterval: REFRESH_MS,
}

/** Asks again for everything that failed: an outage usually hits every panel at once. */
export function useRetryFailed() {
  const { cache, mutate } = useSWRConfig()
  return useCallback(() => {
    for (const key of cache.keys()) {
      if (cache.get(key)?.error) void mutate(key)
    }
  }, [cache, mutate])
}

/** One group of variables over an area. Without an area, nothing is asked. */
export function useGridForecast(area: GridArea | null, group: GridGroup, model: ModelChoice) {
  return useSWR<WeatherGrid, Error>(
    area && ['grid', group, model, area.bounds, area.level, area.timeZone],
    async () => toWeatherGrid(await api.grid(area!, group, model)),
    { ...OPTIONS, keepPreviousData: true },
  )
}

function usePointResource<T>(name: string, position: Coordinates | null, load: (position: Coordinates) => Promise<T>) {
  const key = position && [name, position.lat.toFixed(4), position.lng.toFixed(4)]
  return useSWR<T, Error>(key, () => load(position!), OPTIONS)
}

export const usePointForecast = (position: Coordinates | null, model: ModelChoice) =>
  usePointResource(`point ${model}`, position, (place) => api.point(place, model))
export const useModelsForecast = (position: Coordinates | null) => usePointResource('models', position, api.models)
export const useAirForecast = (position: Coordinates | null) => usePointResource('air', position, api.airQuality)
export const useFloodForecast = (position: Coordinates | null) => usePointResource('flood', position, api.flood)
export const useLocality = (position: Coordinates | null) => usePointResource('locality', position, api.locality)

export function usePlaceSearch(query: string) {
  return useSWR(query.length >= 2 ? ['places', query] : null, () => api.searchPlaces(query), {
    ...OPTIONS,
    refreshInterval: 0,
    keepPreviousData: true,
  })
}

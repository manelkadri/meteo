'use client'

import { useCallback, useMemo } from 'react'
import useSWR, { useSWRConfig, type SWRConfiguration } from 'swr'
import { toWeatherGrid, type WeatherGrid } from '@/frontend/domain/grid'
import type { Country } from '@/frontend/domain/countries'
import type { SelectedPoint } from '@/frontend/domain/saved-view'
import type { Department } from '@/frontend/domain/vigilance'
import { useLanguage } from '@/frontend/language/language-context'
import type { GridGroup, ModelChoice } from '@/shared/forecast'
import type { GridArea } from '@/shared/grid'
import type { Vigilance, WorldLevels, WorldWarnings } from '@/shared/vigilance'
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
export const useSeaForecast = (position: Coordinates | null) => usePointResource('sea', position, api.sea)
export const useFloodForecast = (position: Coordinates | null) => usePointResource('flood', position, api.flood)

/** Warnings can change at any time. Coming back to the tab is a good moment to look again. */
const WARNING_OPTIONS: SWRConfiguration = {
  refreshInterval: 5 * 60_000,
  dedupingInterval: 60_000,
  errorRetryInterval: 60_000,
}

/** Météo-France, for mainland France. */
export const useVigilance = () => useSWR<Vigilance, Error>('vigilance', api.vigilance, WARNING_OPTIONS)

/** The other countries. Without levels, nothing is asked. */
export const useWorldWarnings = (levels: WorldLevels | null) =>
  useSWR<WorldWarnings, Error>(levels && ['world warnings', levels], () => api.worldWarnings(levels!), WARNING_OPTIONS)

const FILE_OPTIONS: SWRConfiguration = { ...OPTIONS, refreshInterval: 0 }

/** Outlines of the French departments. */
export const useDepartments = () => useSWR<Department[], Error>('departments', api.departments, FILE_OPTIONS)

/** Outlines of the countries. */
export const useCountries = () => useSWR<Country[], Error>('countries', api.countries, FILE_OPTIONS)

/** Names of places come in the language of the interface. */
export function useLocality(position: Coordinates | null) {
  const { id } = useLanguage()
  return usePointResource(`locality ${id}`, position, (place) => api.locality(place, id))
}

/** A place found by its French name keeps it until the English one is known, and the other way round. */
export function useNamedPoint(point: SelectedPoint | null): SelectedPoint | null {
  const { id: language } = useLanguage()
  const asked = point?.id !== undefined && point.language !== language ? point.id : null
  const { data } = useSWR(asked !== null && ['place name', language, asked], () => api.placeName(asked!, language), {
    ...OPTIONS,
    refreshInterval: 0,
  })
  return useMemo(() => (point && data ? { ...point, name: data.name, language } : point), [point, data, language])
}

export function usePlaceSearch(query: string) {
  const { id } = useLanguage()
  return useSWR(query.length >= 2 ? ['places', id, query] : null, () => api.searchPlaces(query, id), {
    ...OPTIONS,
    refreshInterval: 0,
    keepPreviousData: true,
  })
}

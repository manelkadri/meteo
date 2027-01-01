'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useGridForecast, useRetryFailed } from '@/frontend/api/hooks'
import type { MapView, WeatherGrids } from '@/frontend/domain/grid'
import { AUTO_MODEL, type GridGroup, type ModelChoice } from '@/shared/forecast'
import { computeGridArea, gridCoversView, type GridArea } from '@/shared/grid'

/** Wait for the end of a pan or a zoom before asking for a new zone. */
const SETTLE_MS = 550

interface GridOptions {
  timeZone: string
  model: ModelChoice
  /** Groups that a visible layer needs. The first one is always loaded: it gives the hours. */
  groups: ReadonlySet<GridGroup>
}

/** Forecast grids that follow the displayed zone, reused as long as they cover the view. */
export function useForecastGrid({ timeZone, model, groups }: GridOptions) {
  const [area, setArea] = useState<GridArea | null>(null)
  const timer = useRef<number>(undefined)
  const started = useRef(false)

  // Same zone, hours of the new place.
  if (area && area.timeZone !== timeZone) setArea({ ...area, timeZone })

  const cover = useCallback(
    (view: MapView) => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(
        () =>
          setArea((current) =>
            current && gridCoversView(current, view.bounds) ? current : computeGridArea(view.bounds, timeZone),
          ),
        started.current ? SETTLE_MS : 0,
      )
      started.current = true
    },
    [timeZone],
  )
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const base = useGridForecast(area, 'base', model)
  const hazards = useGridForecast(groups.has('hazards') ? area : null, 'hazards', model)
  const upperWind = useGridForecast(groups.has('upperWind') ? area : null, 'upperWind', model)
  // These have a source of their own, whatever the weather model.
  const environment = useGridForecast(groups.has('environment') ? area : null, 'environment', AUTO_MODEL)
  const sea = useGridForecast(groups.has('sea') ? area : null, 'sea', AUTO_MODEL)
  const grids = useMemo(
    (): WeatherGrids => ({
      base: base.data ?? null,
      hazards: hazards.data ?? null,
      upperWind: upperWind.data ?? null,
      environment: environment.data ?? null,
      sea: sea.data ?? null,
    }),
    [base.data, hazards.data, upperWind.data, environment.data, sea.data],
  )
  const all = [base, hazards, upperWind, environment, sea]

  return {
    grids,
    /** The one that is always there: it gives the zone and the hours. */
    grid: grids.base,
    error: all.find(({ error }) => error)?.error ?? null,
    loading: area === null || all.some(({ isValidating }) => isValidating),
    /** Groups that the map is waiting for. A refresh of what is already on screen does not count. */
    pending: {
      base: area === null || base.isLoading,
      hazards: hazards.isLoading,
      upperWind: upperWind.isLoading,
      environment: environment.isLoading,
      sea: sea.isLoading,
    } satisfies Record<GridGroup, boolean>,
    retry: useRetryFailed(),
    cover,
  }
}

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useGridForecast, useRetryFailed } from '@/frontend/api/hooks'
import type { MapView } from '@/frontend/domain/grid'
import { computeGridRequest, gridCoversView, type GridRequest } from '@/shared/grid'

/** Wait for the end of a pan or a zoom before asking for a new zone. */
const SETTLE_MS = 550

/** Forecast grid that follows the displayed zone, reused as long as it covers the view. */
export function useForecastGrid(timeZone: string) {
  const [request, setRequest] = useState<GridRequest | null>(null)
  const timer = useRef<number>(undefined)
  const started = useRef(false)

  // Same zone, hours of the new place.
  if (request && request.timeZone !== timeZone) setRequest({ ...request, timeZone })

  const cover = useCallback(
    (view: MapView) => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(
        () =>
          setRequest((current) =>
            current && gridCoversView(current, view.bounds, view.zoom, timeZone)
              ? current
              : computeGridRequest(view.bounds, view.zoom, timeZone),
          ),
        started.current ? SETTLE_MS : 0,
      )
      started.current = true
    },
    [timeZone],
  )
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const { data, error, isValidating } = useGridForecast(request)
  const retry = useRetryFailed()
  return {
    grid: data ?? null,
    error: error ?? null,
    loading: request === null || isValidating,
    retry,
    cover,
  }
}

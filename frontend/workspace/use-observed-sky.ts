'use client'

import { useEffect, useState } from 'react'
import { loadObservedSky } from '@/frontend/api/satellite'
import { HOUR_MS, canBeObserved, type ObservedSky } from '@/frontend/domain/satellite'
import type { BBox } from '@/shared/grid'

/** One image takes about 5 MB: enough for a playback of the day, not more. */
const MAX_KEPT = 14
/** Hours asked in advance during the playback. */
const AHEAD = 2
/** Wait for the slider to stop before asking for an hour. */
const SETTLE_MS = 180
const RETRY_MS = 5 * 60_000

const kept = new Map<string, Promise<ObservedSky>>()

const keyOf = ({ west, south, east, north }: BBox, instant: number) => [west, south, east, north, instant].join()

/** Images already asked are not asked again. The oldest ones are forgotten. */
function request(area: BBox, instant: number): Promise<ObservedSky> {
  const key = keyOf(area, instant)
  const sky =
    kept.get(key) ??
    loadObservedSky(area, instant).catch((error) => {
      kept.delete(key)
      // The image of the current hour comes about 25 minutes later. Until then, the one before is still real.
      if (Date.now() - instant > HOUR_MS) throw error
      return loadObservedSky(area, instant - HOUR_MS)
    })
  kept.delete(key)
  kept.set(key, sky)
  if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!)
  return sky
}

interface Hour {
  instant: number
  now: number
  playing: boolean
}

/**
 * Real clouds of the selected hour. `forecast`: the hour has not come yet, or the satellite does not see the
 * area: the clouds of the forecast are drawn. `loading` keeps the former image on the map.
 */
export function useObservedSky(area: BBox | null, { instant, now, playing }: Hour, wanted: boolean) {
  const [answer, setAnswer] = useState<{ key: string; sky: ObservedSky | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = wanted && area && canBeObserved(area, instant, now) ? keyOf(area, instant) : null

  useEffect(() => {
    if (!key || !area) return
    let cancelled = false
    const id = window.setTimeout(
      () => {
        request(area, instant).then(
          (sky) => {
            if (!cancelled) setAnswer({ key, sky })
          },
          (error) => {
            console.warn('Image satellite', error)
            if (!cancelled) setAnswer({ key, sky: null })
          },
        )
        for (let hour = 1; playing && hour <= AHEAD; hour++) {
          const next = instant + hour * HOUR_MS
          // A failure will be reported when its turn comes.
          if (canBeObserved(area, next, Date.now())) request(area, next).catch(() => {})
        }
      },
      playing || kept.has(key) ? 0 : SETTLE_MS,
    )
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [key, area, instant, playing, attempt])

  // Not published yet, or a failure: asked again later.
  const outdated = key !== null && answer?.key === key && answer.sky?.instant !== instant
  useEffect(() => {
    if (!outdated) return
    const id = window.setInterval(() => {
      if (key) kept.delete(key)
      setAttempt((current) => current + 1)
    }, RETRY_MS)
    return () => window.clearInterval(id)
  }, [outdated, key])

  if (key === null) return { state: 'forecast' as const, sky: null }
  if (answer?.key !== key) return { state: 'loading' as const, sky: answer?.sky ?? null }
  return answer.sky ? { state: 'observed' as const, sky: answer.sky } : { state: 'forecast' as const, sky: null }
}

'use client'

import { useEffect, useState } from 'react'
import { loadObservedFlashes, loadObservedSky } from '@/frontend/api/satellite'
import { HOUR_MS, canBeObserved } from '@/frontend/domain/satellite'
import type { BBox } from '@/shared/grid'

/** One hour of clouds takes about 5 MB: enough for a playback of the day, not more. */
const MAX_KEPT = 14
/** Hours asked in advance during the playback. */
const AHEAD = 2
/** Wait for the slider to stop before asking for an hour. */
const SETTLE_MS = 180
const RETRY_MS = 5 * 60_000

const keyOf = ({ west, south, east, north }: BBox, instant: number) => [west, south, east, north, instant].join()

/** Hours of observations already asked. They are not asked again, and the oldest ones are forgotten. */
class ObservedHours<T> {
  private readonly kept = new Map<string, Promise<T>>()

  constructor(private readonly load: (area: BBox, instant: number) => Promise<T>) {}

  has(key: string) {
    return this.kept.has(key)
  }

  forget(key: string) {
    this.kept.delete(key)
  }

  request(area: BBox, instant: number): Promise<T> {
    const key = keyOf(area, instant)
    const hour =
      this.kept.get(key) ??
      this.load(area, instant).catch((error) => {
        this.kept.delete(key)
        // The image of the current hour comes about 25 minutes later. Until then, the one before is still real.
        if (Date.now() - instant > HOUR_MS) throw error
        return this.load(area, instant - HOUR_MS)
      })
    this.kept.delete(key)
    this.kept.set(key, hour)
    if (this.kept.size > MAX_KEPT) this.kept.delete(this.kept.keys().next().value!)
    return hour
  }
}

const SKIES = new ObservedHours(loadObservedSky)
const FLASHES = new ObservedHours(loadObservedFlashes)

interface Hour {
  instant: number
  now: number
  playing: boolean
}

/**
 * What the satellite saw at the selected hour. `none`: the hour has not come yet, or the satellite does not see the
 * area. `loading` keeps the former image on the map.
 */
function useObserved<T extends { instant: number }>(
  hours: ObservedHours<T>,
  area: BBox | null,
  { instant, now, playing }: Hour,
  wanted: boolean,
) {
  const [answer, setAnswer] = useState<{ key: string; data: T | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const key = wanted && area && canBeObserved(area, instant, now) ? keyOf(area, instant) : null

  useEffect(() => {
    if (!key || !area) return
    let cancelled = false
    const id = window.setTimeout(
      () => {
        hours.request(area, instant).then(
          (data) => {
            if (!cancelled) setAnswer({ key, data })
          },
          (error) => {
            console.warn('Image satellite', error)
            if (!cancelled) setAnswer({ key, data: null })
          },
        )
        for (let hour = 1; playing && hour <= AHEAD; hour++) {
          const next = instant + hour * HOUR_MS
          // A failure will be reported when its turn comes.
          if (canBeObserved(area, next, Date.now())) hours.request(area, next).catch(() => {})
        }
      },
      playing || hours.has(key) ? 0 : SETTLE_MS,
    )
    return () => {
      cancelled = true
      window.clearTimeout(id)
    }
  }, [hours, key, area, instant, playing, attempt])

  // Not published yet, or a failure: asked again later.
  const outdated = key !== null && answer?.key === key && answer.data?.instant !== instant
  useEffect(() => {
    if (!outdated) return
    const id = window.setInterval(() => {
      if (key) hours.forget(key)
      setAttempt((current) => current + 1)
    }, RETRY_MS)
    return () => window.clearInterval(id)
  }, [hours, outdated, key])

  if (key === null) return { state: 'none' as const, data: null }
  if (answer?.key !== key) return { state: 'loading' as const, data: answer?.data ?? null }
  return answer.data ? { state: 'observed' as const, data: answer.data } : { state: 'none' as const, data: null }
}

/** Real clouds. Without them, the clouds of the forecast are drawn. */
export const useObservedSky = (area: BBox | null, hour: Hour, wanted: boolean) => useObserved(SKIES, area, hour, wanted)

/** Real lightning. */
export const useObservedFlashes = (area: BBox | null, hour: Hour, wanted: boolean) =>
  useObserved(FLASHES, area, hour, wanted)

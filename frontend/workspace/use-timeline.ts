'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { indexAtInstant, toInstants } from '@/frontend/domain/time'
import { DEFAULT_TIME_ZONE } from '@/shared/grid'

const STEP_MS = 850
const MINUTE = 60_000

function subscribeToMinutes(notify: () => void) {
  const id = window.setInterval(notify, 10_000)
  return () => window.clearInterval(id)
}

/** Current instant, rounded down to the minute. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribeToMinutes,
    () => Math.floor(Date.now() / MINUTE) * MINUTE,
    () => 0,
  )
}

/**
 * Selected hour of the forecast. The selection is stored as an instant, not as an index: it stays
 * on the same moment when the grid is reloaded or when the time zone changes. `null` follows the
 * current hour.
 */
export function useTimeline(times: string[] | undefined, timeZone: string = DEFAULT_TIME_ZONE) {
  const now = useNow()
  const [selected, setSelected] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)

  const instants = useMemo(() => (times ? toInstants(times, timeZone) : []), [times, timeZone])
  const nowIndex = indexAtInstant(instants, now)
  const index = selected === null ? nowIndex : indexAtInstant(instants, selected)
  const ready = instants.length > 0

  const step = useCallback(
    (delta: number) => {
      if (instants.length === 0) return
      setSelected((current) => {
        const from = indexAtInstant(instants, current ?? Date.now())
        return instants[(from + delta + instants.length) % instants.length]
      })
    },
    [instants],
  )

  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => step(1), STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, step])

  const selectInstant = useCallback((instant: number) => {
    setPlaying(false)
    setSelected(instant)
  }, [])

  return {
    ready,
    times: times ?? [],
    timeZone,
    instants,
    now,
    nowIndex,
    index,
    /** Selected instant, in epoch milliseconds. */
    instant: instants[index] ?? now,
    /** Selected hour as a wall-clock label in `timeZone`. */
    time: times?.[index] ?? null,
    playing,
    togglePlay: () => setPlaying((current) => ready && !current),
    step: (delta: number) => {
      setPlaying(false)
      step(delta)
    },
    select: (target: number) => selectInstant(instants[target]),
    selectInstant,
    followNow: () => {
      setPlaying(false)
      setSelected(null)
    },
  }
}

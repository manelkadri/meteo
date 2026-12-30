'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { indexAtInstant, toInstants } from '@/frontend/domain/time'
import { DEFAULT_TIME_ZONE } from '@/shared/grid'

const STEP_MS = 850
/** Steps the playback waits for an image before it goes on without it. */
const MAX_WAIT = 6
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

  /** True while the image of the selected hour is on its way: the playback waits for it. */
  const busy = useRef(false)
  const setBusy = useCallback((value: boolean) => {
    busy.current = value
  }, [])

  // Starts again from the first hour after the last one.
  useEffect(() => {
    if (!playing || instants.length === 0) return
    let waited = 0
    const next = (current: number | null) =>
      instants[(indexAtInstant(instants, current ?? Date.now()) + 1) % instants.length]
    const id = window.setInterval(() => {
      if (busy.current && waited++ < MAX_WAIT) return
      waited = 0
      setSelected(next)
    }, STEP_MS)
    return () => window.clearInterval(id)
  }, [playing, instants])

  /** Selection to go back to after a peek. Null when there is none, or once another hour has been chosen. */
  const former = useRef<{ selected: number | null } | null>(null)

  const selectInstant = useCallback((instant: number | null) => {
    former.current = null
    setPlaying(false)
    setSelected(instant)
  }, [])

  /** Shows a moment without choosing it for good: `endPeek` goes back to the selection. */
  function peek(instant: number) {
    const origin = former.current ?? { selected }
    selectInstant(instant)
    former.current = origin
  }

  function endPeek() {
    if (former.current) selectInstant(former.current.selected)
  }

  function togglePlay() {
    former.current = null
    setPlaying((current) => ready && !current)
  }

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
    /** True while no hour is chosen: the selection moves with the clock. */
    followsNow: selected === null,
    playing,
    togglePlay,
    select: (target: number) => selectInstant(instants[target]),
    selectInstant,
    peek,
    endPeek,
    setBusy,
    followNow: () => selectInstant(null),
  }
}

'use client'

import { useMemo } from 'react'
import { indexAtInstant, toInstants } from '@/frontend/domain/time'
import { useWorkspace } from './workspace-context'

/** Links the hours of a place to the timeline: which one is selected, and how to select another. */
export function usePlaceHours(times: string[], timeZone: string) {
  const { timeline } = useWorkspace()
  const instants = useMemo(() => toInstants(times, timeZone), [times, timeZone])
  return {
    index: indexAtInstant(instants, timeline.instant),
    nowIndex: indexAtInstant(instants, timeline.now),
    select: (index: number) => timeline.selectInstant(instants[index]),
    /** Only for as long as the current tab is open. */
    peek: (index: number) => timeline.peek(instants[index]),
  }
}

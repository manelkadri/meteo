'use client'

import { useEffect, useEffectEvent } from 'react'
import { SEARCH_INPUT_ID } from '@/frontend/features/search/search-field'
import { useWorkspace } from './workspace-context'

export const SHORTCUTS = {
  play: 'Espace',
  previous: 'P',
  next: 'S',
  now: 'M',
  flat: '1',
  relief: '2',
  immersive: '3',
} as const

/** Elements that already use the keyboard for themselves. */
const BUSY = 'input, textarea, select, [role^="menu"], [role="dialog"]'

export function useShortcuts() {
  const { timeline, changeMode } = useWorkspace()

  const handle = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const target = event.target as HTMLElement
    if (target.closest(BUSY)) return

    const digit = { Digit1: '2d', Digit2: '3d', Digit3: 'immersive' }[event.code]
    const key = event.key.toLowerCase()
    if (digit) changeMode(digit as '2d')
    // The space bar also presses the focused button.
    else if (key === ' ' && !target.closest('button, a')) timeline.togglePlay()
    else if (key === 'p') timeline.step(-1)
    else if (key === 's') timeline.step(1)
    else if (key === 'm') timeline.followNow()
    else if (key === '/') document.getElementById(SEARCH_INPUT_ID)?.focus()
    else return
    event.preventDefault()
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handle(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])
}

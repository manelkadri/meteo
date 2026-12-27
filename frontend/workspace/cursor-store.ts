'use client'

import { useSyncExternalStore } from 'react'

interface Cursor {
  lng: number
  lat: number
}

/**
 * Position of the pointer on the map. It changes at every mouse move, so it lives outside React
 * state: only the status bar renders again.
 */
let cursor: Cursor | null = null
const listeners = new Set<() => void>()

export function setCursor(next: Cursor | null) {
  cursor = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

export function useCursor(): Cursor | null {
  return useSyncExternalStore(
    subscribe,
    () => cursor,
    () => null,
  )
}

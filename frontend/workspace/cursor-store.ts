'use client'

import { useSyncExternalStore } from 'react'

interface Cursor {
  lng: number
  lat: number
  /**
   * Place on the map, in pixels from its four edges: from the left and the top, then from the other side. Absent on
   * the globe, and while the map is being moved.
   */
  pixel?: { x: number; y: number; right: number; bottom: number }
}

/**
 * Position of the pointer on the map. It changes at every mouse move, so it lives outside React
 * state: only the status bar and the bubble beside the pointer render again.
 */
let cursor: Cursor | null = null
const listeners = new Set<() => void>()

export function setCursor(next: Cursor | null) {
  cursor = next
  listeners.forEach((notify) => notify())
}

/** While the map is dragged, the same place stays under the pointer, but the bubble would be in the way. */
export function dropCursorPixel() {
  if (cursor) setCursor({ lng: cursor.lng, lat: cursor.lat })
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

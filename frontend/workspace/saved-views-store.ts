'use client'

import { useSyncExternalStore } from 'react'
import type { SavedView, ViewSettings } from '@/frontend/domain/saved-view'

/** Views stay in the browser: there is no account, and nothing is sent to the server. */
const KEY = 'embellie.vues'
/** Name of the list before the application changed its own. */
const FORMER_KEY = 'meteogis.vues'
const MAX_VIEWS = 30
const NONE: SavedView[] = []

let views: SavedView[] | null = null
const listeners = new Set<() => void>()

function read(): SavedView[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(FORMER_KEY) ?? '[]')
    return Array.isArray(stored) ? (stored as SavedView[]) : NONE
  } catch (error) {
    console.warn('Vues enregistrées', error)
    return NONE
  }
}

/** Throws when the browser refuses to store data. */
function write(next: SavedView[]) {
  localStorage.setItem(KEY, JSON.stringify(next))
  views = next
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  // Another tab of the application has changed the list.
  const refresh = (event: StorageEvent) => {
    if (event.key !== null && event.key !== KEY) return
    views = null
    notify()
  }
  listeners.add(notify)
  window.addEventListener('storage', refresh)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', refresh)
  }
}

const current = () => (views ??= read())

/** Views saved in this browser, the latest first. */
export function useSavedViews() {
  return {
    views: useSyncExternalStore(subscribe, current, () => NONE),
    /** The oldest view leaves when there are too many. */
    save: (name: string, settings: ViewSettings) =>
      write([{ ...settings, id: String(Date.now()), name }, ...current()].slice(0, MAX_VIEWS)),
    remove: (id: string) => write(current().filter((view) => view.id !== id)),
  }
}

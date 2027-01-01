'use client'

import { useSyncExternalStore } from 'react'
import type { Alert } from '@/frontend/domain/vigilance'

/** Alerts already read in this browser. Nothing is sent to the server. */
const KEY = 'embellie.alertes'

let seen: string | null = null
const listeners = new Set<() => void>()

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

const current = () => (seen ??= read())

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

/** A hazard is new when it was not there, or not as grave, and once again on the next day. */
const signatures = (alerts: Alert[], day: string) =>
  alerts.map(({ country, hazard, level }) => `${day} ${country} ${hazard} ${level}`)

/** `day` as in "2027-01-01". */
export function useSeenAlerts(alerts: Alert[], day: string) {
  const known = useSyncExternalStore(subscribe, current, () => '').split(',')
  const present = signatures(alerts, day)
  return {
    unseen: present.some((signature) => !known.includes(signature)),
    markSeen() {
      // The other countries read on the same day stay read. Those of the former days are of no use.
      seen = [...new Set([...known.filter((signature) => signature.startsWith(day)), ...present])].join()
      try {
        localStorage.setItem(KEY, seen)
      } catch {
        // A private window can refuse: the alerts stay read until the page is closed.
      }
      listeners.forEach((notify) => notify())
    },
  }
}

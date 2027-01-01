'use client'

import { useSyncExternalStore } from 'react'
import { arrange, familiesOf, isFamily } from '@/frontend/domain/layer-order'
import { STACK_ORDER, type FamilyId, type LayerId } from '@/frontend/domain/layers'
import { DEFAULT_PRESET } from '@/frontend/domain/presets'

/** How someone arranged the list of layers. It stays in the browser, like the saved views. */
const KEY = 'embellie.couches'

interface LayerPanel {
  /** From the top of the stack to the bottom. */
  order: LayerId[]
  /** Families that are unfolded. */
  open: FamilyId[]
}

/** The families of the first suggestion are unfolded: what is on the map can be seen in the list. */
const FIRST: LayerPanel = { order: STACK_ORDER, open: familiesOf(DEFAULT_PRESET.layers) }

let panel: LayerPanel | null = null
const listeners = new Set<() => void>()

const textsOf = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null

function read(): LayerPanel {
  try {
    const stored: { order?: unknown; open?: unknown } | null = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return {
      order: arrange(textsOf(stored?.order) ?? []),
      open: textsOf(stored?.open)?.filter(isFamily) ?? FIRST.open,
    }
  } catch (error) {
    console.warn('Ordre des couches', error)
    return FIRST
  }
}

const current = () => (panel ??= read())

function keep(change: Partial<LayerPanel>) {
  panel = { ...current(), ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(panel))
  } catch {
    // A private window can refuse: the list stays as it is until the page is closed.
  }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

export const keepOrder = (order: LayerId[]) => keep({ order })

/** Unfolds these families. The others stay as they are. */
export const openFamilies = (ids: FamilyId[]) => keep({ open: [...new Set([...current().open, ...ids])] })

export function toggleFamily(id: FamilyId) {
  const { open } = current()
  keep({ open: open.includes(id) ? open.filter((other) => other !== id) : [...open, id] })
}

export const resetPanel = () => keep(FIRST)

export const useLayerPanel = () => useSyncExternalStore(subscribe, current, () => FIRST)

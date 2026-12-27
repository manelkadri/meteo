'use client'

import { useCallback, useState } from 'react'
import {
  DEFAULT_WIND_ANIMATION,
  defaultLayers,
  type LayerId,
  type LayerState,
  type WindAnimationState,
} from '@/frontend/domain/layers'

/** Weather layers, from the top of the stack to the bottom. */
export function useLayers() {
  const [items, setItems] = useState(defaultLayers)
  const [selectedId, select] = useState<LayerId>('temperature')
  const [wind, setWindState] = useState(DEFAULT_WIND_ANIMATION)

  const update = useCallback((id: LayerId, patch: Partial<LayerState>) => {
    setItems((current) => current.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)))
  }, [])

  const moveTo = useCallback((id: LayerId, target: number) => {
    setItems((current) => {
      const from = current.findIndex((layer) => layer.id === id)
      const to = Math.max(0, Math.min(current.length - 1, target))
      if (from < 0 || from === to) return current
      const next = [...current]
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })
  }, [])

  return {
    items,
    selectedId,
    select,
    setVisible: useCallback((id: LayerId, visible: boolean) => update(id, { visible }), [update]),
    setOpacity: useCallback((id: LayerId, opacity: number) => update(id, { opacity }), [update]),
    moveTo,
    wind,
    setWind: useCallback(
      (patch: Partial<WindAnimationState>) => setWindState((current) => ({ ...current, ...patch })),
      [],
    ),
    reset: useCallback(() => {
      setItems(defaultLayers())
      setWindState(DEFAULT_WIND_ANIMATION)
    }, []),
  }
}

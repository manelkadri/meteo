'use client'

import { useCallback, useState } from 'react'
import { isInPresets } from '@/frontend/domain/presets'
import {
  DEFAULT_WIND_ANIMATION,
  defaultLayers,
  type LayerId,
  type LayerState,
  type WindAnimationState,
  type WindHeight,
} from '@/frontend/domain/layers'

/** Weather layers, from the top of the stack to the bottom. */
export function useLayers() {
  const [items, setItems] = useState(defaultLayers)
  const [selectedId, select] = useState<LayerId>('temperature')
  const [wind, setWindState] = useState(DEFAULT_WIND_ANIMATION)
  /** Shared by the arrows and the animated wind. */
  const [windHeight, setWindHeight] = useState<WindHeight>('10m')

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

  /** Shows these layers and hides the others. Their order and their opacity do not change. */
  const showOnly = useCallback((ids: readonly LayerId[]) => {
    setItems((current) =>
      current.map((layer) => (isInPresets(layer.id) ? { ...layer, visible: ids.includes(layer.id) } : layer)),
    )
    select(ids[0])
  }, [])

  /** Puts back a whole stack at once: the one of a saved view, or the first one. */
  const restore = useCallback((stack: LayerState[], animation: WindAnimationState, height: WindHeight) => {
    setItems(stack)
    setWindState(animation)
    setWindHeight(height)
  }, [])

  return {
    items,
    selectedId,
    select,
    setVisible: useCallback((id: LayerId, visible: boolean) => update(id, { visible }), [update]),
    setOpacity: useCallback((id: LayerId, opacity: number) => update(id, { opacity }), [update]),
    moveTo,
    showOnly,
    wind,
    setWind: useCallback(
      (patch: Partial<WindAnimationState>) => setWindState((current) => ({ ...current, ...patch })),
      [],
    ),
    windHeight,
    setWindHeight,
    restore,
    reset: useCallback(() => restore(defaultLayers(), DEFAULT_WIND_ANIMATION, '10m'), [restore]),
  }
}

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { arrange, familiesIn, familiesOf, isLayer, moveFamily, moveLayer } from '@/frontend/domain/layer-order'
import { isInPresets } from '@/frontend/domain/presets'
import {
  DEFAULT_WIND_ANIMATION,
  STACK_ORDER,
  defaultLayers,
  type FamilyId,
  type LayerId,
  type LayerState,
  type WindAnimationState,
  type WindHeight,
} from '@/frontend/domain/layers'
import { keepOrder, openFamilies, resetPanel, toggleFamily, useLayerPanel } from './layer-panel-store'

/** Long enough to look from the suggestion to the list. */
const POINTED_MS = 2600

type LayerLooks = Record<LayerId, Omit<LayerState, 'id'>>

const looksOf = (layers: LayerState[]) =>
  Object.fromEntries(layers.map(({ id, visible, opacity }) => [id, { visible, opacity }])) as LayerLooks

/** Weather layers, from the top of the stack to the bottom. */
export function useLayers() {
  const [looks, setLooks] = useState(() => looksOf(defaultLayers()))
  const [selectedId, select] = useState<LayerId>('temperature')
  const [wind, setWindState] = useState(DEFAULT_WIND_ANIMATION)
  /** Shared by the arrows and the animated wind. */
  const [windHeight, setWindHeight] = useState<WindHeight>('10m')

  const panel = useLayerPanel()
  /** Order of a saved view. It does not replace the one of this browser until someone moves something. */
  const [viewOrder, setViewOrder] = useState<LayerId[] | null>(null)
  const order = viewOrder ?? panel.order
  const items = useMemo((): LayerState[] => order.map((id) => ({ id, ...looks[id] })), [order, looks])

  /** Layers that a suggestion has just turned on, to point at them in the list. */
  const [turnedOn, setTurnedOn] = useState<{ ids: readonly LayerId[] } | null>(null)
  useEffect(() => {
    if (!turnedOn) return
    const id = window.setTimeout(() => setTurnedOn(null), POINTED_MS)
    return () => window.clearTimeout(id)
  }, [turnedOn])

  const update = useCallback((id: LayerId, patch: Partial<LayerState>) => {
    setLooks((current) => ({ ...current, [id]: { ...current[id], ...patch } }))
  }, [])

  function rearrange(next: LayerId[]) {
    if (next.every((id, place) => id === order[place])) return
    setViewOrder(null)
    keepOrder(next)
  }

  /** Shows these layers and hides the others. Their order and their opacity do not change. */
  const showOnly = useCallback((ids: readonly LayerId[]) => {
    setLooks((current) =>
      looksOf(
        STACK_ORDER.map((id) => ({
          id,
          ...current[id],
          visible: isInPresets(id) ? ids.includes(id) : current[id].visible,
        })),
      ),
    )
    select(ids[0])
    openFamilies(familiesOf(ids))
    setTurnedOn({ ids })
  }, [])

  return {
    items,
    /** The same layers, by family, in the same order. */
    families: useMemo(() => familiesIn(order), [order]),
    openFamilies: panel.open,
    toggleFamily,
    selectedId,
    select,
    setVisible: useCallback((id: LayerId, visible: boolean) => update(id, { visible }), [update]),
    setOpacity: useCallback((id: LayerId, opacity: number) => update(id, { opacity }), [update]),
    /** Place among the layers of its family. */
    moveLayer: (id: LayerId, place: number) => rearrange(moveLayer(order, id, place)),
    moveFamily: (id: FamilyId, place: number) => rearrange(moveFamily(order, id, place)),
    showOnly,
    turnedOn,
    wind,
    setWind: useCallback(
      (patch: Partial<WindAnimationState>) => setWindState((current) => ({ ...current, ...patch })),
      [],
    ),
    windHeight,
    setWindHeight,
    /** Puts back the layers of a saved view. It can be older than some of them: these start as on the first day. */
    restore: useCallback((stack: LayerState[], animation: WindAnimationState, height: WindHeight) => {
      setLooks({ ...looksOf(defaultLayers()), ...looksOf(stack) })
      setViewOrder(arrange(stack.map(({ id }) => id)))
      openFamilies(familiesOf(stack.flatMap(({ id, visible }) => (visible && isLayer(id) ? id : []))))
      setWindState(animation)
      setWindHeight(height)
    }, []),
    reset: useCallback(() => {
      setLooks(looksOf(defaultLayers()))
      setViewOrder(null)
      resetPanel()
      setTurnedOn(null)
      setWindState(DEFAULT_WIND_ANIMATION)
      setWindHeight('10m')
    }, []),
  }
}

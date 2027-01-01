import type { ModelChoice } from '@/shared/forecast'
import type { LanguageId } from '@/shared/language'
import type { BasemapId } from './basemaps'
import type { MapView } from './grid'
import type { ImmersionSettings } from './immersion'
import { LAYERS, STACK_ORDER, type LayerState, type WindAnimationState, type WindHeight } from './layers'

export type ViewMode = '2d' | '3d' | 'immersive'

export interface SelectedPoint {
  lng: number
  lat: number
  /** Known when the point comes from the search, with the language of that name. */
  name?: string
  id?: number
  language?: LanguageId
  timeZone?: string
}

/** What it takes to find the same screen again. */
export interface ViewSettings {
  mode: ViewMode
  camera: MapView
  basemap: BasemapId
  layers: LayerState[]
  windAnimation: WindAnimationState
  windHeight: WindHeight
  model: ModelChoice
  point: SelectedPoint | null
  exaggeration: number
  hillshade: boolean
  scene: ImmersionSettings
  /** Selected hour in epoch milliseconds, or null to follow the current one. */
  instant: number | null
}

export interface SavedView extends ViewSettings {
  id: string
  name: string
}

/** A view can be older than a layer: each missing one is added just above the one that it usually covers. */
export function completeStack(saved: LayerState[]): LayerState[] {
  const stack = saved.filter(({ id }) => id in LAYERS)
  for (const id of STACK_ORDER.toReversed()) {
    if (stack.some((layer) => layer.id === id)) continue
    const below = STACK_ORDER[STACK_ORDER.indexOf(id) + 1]
    const place = stack.findIndex((layer) => layer.id === below)
    const layer = { id, visible: LAYERS[id].defaultVisible, opacity: LAYERS[id].defaultOpacity }
    stack.splice(place < 0 ? stack.length : place, 0, layer)
  }
  return stack
}

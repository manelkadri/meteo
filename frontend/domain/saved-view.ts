import type { ModelChoice } from '@/shared/forecast'
import type { BasemapId } from './basemaps'
import type { MapView } from './grid'
import type { ImmersionSettings } from './immersion'
import { LAYERS, STACK_ORDER, type LayerState, type WindAnimationState, type WindHeight } from './layers'

export type ViewMode = '2d' | '3d' | 'immersive'

export const MODE_NAMES: Record<ViewMode, string> = { '2d': '2D', '3d': 'Relief', immersive: 'Globe' }

export interface SelectedPoint {
  lng: number
  lat: number
  /** Known when the point comes from the search. */
  name?: string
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

/** A view can be older than a layer: the missing ones are added, hidden, under the others. */
export function completeStack(saved: LayerState[]): LayerState[] {
  const known = saved.filter(({ id }) => id in LAYERS)
  const missing = STACK_ORDER.filter((id) => !known.some((layer) => layer.id === id))
  return [...known, ...missing.map((id) => ({ id, visible: false, opacity: LAYERS[id].defaultOpacity }))]
}

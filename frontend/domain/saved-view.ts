import type { ModelChoice } from '@/shared/forecast'
import type { LanguageId } from '@/shared/language'
import type { BasemapId } from './basemaps'
import type { MapView } from './grid'
import type { ImmersionSettings } from './immersion'
import type { LayerState, WindAnimationState, WindHeight } from './layers'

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

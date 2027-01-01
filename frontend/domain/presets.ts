import { LAYERS, STACK_ORDER, type LayerId, type LayerState } from './layers'

/** Sets of layers that answer one question. Their names and explanations are in the texts of each language. */
export const PRESETS = [
  { id: 'essential', layers: STACK_ORDER.filter((id) => id !== 'vigilance' && LAYERS[id].defaultVisible) },
  { id: 'storm', layers: ['gusts', 'pressure', 'rain'] },
  { id: 'thunder', layers: ['lightning', 'storm-risk', 'rain'] },
  { id: 'rain', layers: ['clouds-high', 'clouds-mid', 'clouds-low', 'rain'] },
  { id: 'mountain', layers: ['gusts', 'freezing-level', 'snow', 'temperature'] },
  { id: 'seaside', layers: ['waves', 'wind', 'rain', 'temperature'] },
  { id: 'road', layers: ['rain', 'snow', 'visibility', 'temperature'] },
  { id: 'health', layers: ['uv', 'pollen', 'air-quality'] },
] as const satisfies { id: string; layers: LayerId[] }[]

export type Preset = (typeof PRESETS)[number]
export type PresetId = Preset['id']

/** The one of the first visit. */
export const DEFAULT_PRESET = PRESETS[0]

/** The official warnings are not part of a choice of weather: no preset turns them on or off. */
export const isInPresets = (id: LayerId) => id !== 'vigilance'

/** The preset on screen, if the visible layers are exactly those of one. */
export function presetOf(items: LayerState[]): Preset | undefined {
  const visible = items.filter(({ id, visible }) => visible && isInPresets(id)).map(({ id }) => id)
  return PRESETS.find(
    ({ layers }) => layers.length === visible.length && (layers as readonly LayerId[]).every((id) => visible.includes(id)),
  )
}

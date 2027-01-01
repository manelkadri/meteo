import type { LanguageId } from '@/shared/language'

export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

/** Shown until someone chooses. The names of the IGN map are part of its images, in French only. */
const DEFAULT_BASEMAP: Record<LanguageId, BasemapId> = { fr: 'plan-ign', en: 'osm' }

/** Countries that the IGN draws in detail. New Caledonia and French Polynesia are not among them. */
const IGN_COUNTRIES = ['FR', 'MF', 'BL', 'PM']
/** Zoom from which the map asks for images that the IGN only has for these countries. */
const IGN_DETAIL_ZOOM = 6.5

/** True where the IGN map would be a blur. `country` is the one on the map, or null at sea. */
export const isBeyondIgn = (country: string | null, zoom: number) =>
  zoom >= IGN_DETAIL_ZOOM && !IGN_COUNTRIES.includes(country ?? '')

export interface BasemapChoice {
  id: BasemapId
  /** Language of the interface when it was made. */
  language: LanguageId
  /** True when it was made where the IGN has no detail. */
  beyondIgn: boolean
}

/**
 * The IGN map is left aside on an English screen, where its French names would stay, and where it has no detail. Except
 * for someone who asked for it right there.
 */
export function basemapFor(language: LanguageId, choice: BasemapChoice | null, beyondIgn: boolean): BasemapId {
  const id = choice && (choice.id !== 'plan-ign' || choice.language === language) ? choice.id : DEFAULT_BASEMAP[language]
  return id === 'plan-ign' && beyondIgn && !choice?.beyondIgn ? 'osm' : id
}

interface Basemap {
  id: BasemapId
  thumb: string
  /** A drawing on a light ground, as opposed to a photo: its colours are turned over in the dark theme. */
  drawn: boolean
}

export const BASEMAPS: Basemap[] = [
  { id: 'plan-ign', thumb: '/thumbs/ign.png', drawn: true },
  { id: 'osm', thumb: '/thumbs/osm.png', drawn: true },
  { id: 'ortho', thumb: '/thumbs/ortho.jpg', drawn: false },
]

/** Greys that white and black become in the dark theme, from 0 to 1, and the share of colour that is left. */
export const DARK_DRAWING = { white: 0.19, black: 0.9, colour: 0.3 }

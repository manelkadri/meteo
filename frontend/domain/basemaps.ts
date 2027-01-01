import type { LanguageId } from '@/shared/language'

export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

/** Shown until someone chooses. The names of the IGN map are part of its images, in French only. */
const DEFAULT_BASEMAP: Record<LanguageId, BasemapId> = { fr: 'plan-ign', en: 'osm' }

export interface BasemapChoice {
  id: BasemapId
  /** Language of the interface when it was made. */
  language: LanguageId
}

/** The IGN map that someone chose in French would leave French names on an English screen: that choice is not followed. */
export function basemapFor(language: LanguageId, choice: BasemapChoice | null): BasemapId {
  const followed = choice && (choice.id !== 'plan-ign' || choice.language === language)
  return followed ? choice.id : DEFAULT_BASEMAP[language]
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

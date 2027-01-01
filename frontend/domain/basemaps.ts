export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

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

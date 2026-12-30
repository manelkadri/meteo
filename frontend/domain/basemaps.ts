export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

export const BASEMAPS: { id: BasemapId; thumb: string }[] = [
  { id: 'plan-ign', thumb: '/thumbs/ign.png' },
  { id: 'osm', thumb: '/thumbs/osm.png' },
  { id: 'ortho', thumb: '/thumbs/ortho.jpg' },
]

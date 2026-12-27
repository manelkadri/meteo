export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

export const BASEMAPS: { id: BasemapId; name: string; shortName: string; thumb: string }[] = [
  { id: 'plan-ign', name: 'Plan IGN', shortName: 'Plan IGN', thumb: '/thumbs/ign.png' },
  { id: 'osm', name: 'OpenStreetMap', shortName: 'OSM', thumb: '/thumbs/osm.png' },
  { id: 'ortho', name: 'Photo aérienne', shortName: 'Photo', thumb: '/thumbs/ortho.jpg' },
]

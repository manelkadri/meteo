export type BasemapId = 'plan-ign' | 'osm' | 'ortho'

export interface BasemapDef {
  id: BasemapId
  name: string
  hint: string
  thumb: string
}

export const BASEMAPS: BasemapDef[] = [
  { id: 'plan-ign', name: 'Plan IGN', hint: 'Géoplateforme', thumb: '/thumbs/ign.png' },
  { id: 'osm', name: 'OpenStreetMap', hint: 'Rues et lieux', thumb: '/thumbs/osm.png' },
  { id: 'ortho', name: 'Photo aérienne', hint: 'BD ORTHO', thumb: '/thumbs/ortho.jpg' },
]

export type ViewMode = '2d' | '3d' | 'immersive'

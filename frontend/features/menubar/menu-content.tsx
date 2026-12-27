'use client'

import { BASEMAPS } from '@/frontend/domain/basemaps'
import { GLOBE_LAYER_IDS, LAYERS } from '@/frontend/domain/layers'
import { MenuCheckItem, MenuRadioGroup } from '@/frontend/ui/menu'
import { PaletteBar } from '@/frontend/ui/palette-scale'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Entries shared by the menu bar and by the pop-up buttons of the toolbar. */

export function BasemapItems() {
  const { basemap, setBasemap } = useWorkspace()
  return (
    <MenuRadioGroup
      label="Fond de carte"
      value={basemap}
      onChange={setBasemap}
      options={BASEMAPS.map(({ id, name }) => ({ id, label: name }))}
    />
  )
}

export function LayerItems() {
  const { layers, mode } = useWorkspace()
  return layers.items.map(({ id, visible }) => (
    <MenuCheckItem
      key={id}
      checked={visible}
      disabled={mode === 'immersive' && !GLOBE_LAYER_IDS.includes(id)}
      onChange={(checked) => {
        layers.setVisible(id, checked)
        layers.select(id)
      }}
    >
      <PaletteBar stops={LAYERS[id].stops} domain={LAYERS[id].domain} className="h-3 w-5" />
      {LAYERS[id].name}
    </MenuCheckItem>
  ))
}

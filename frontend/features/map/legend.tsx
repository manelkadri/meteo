'use client'

import { LAYERS } from '@/frontend/domain/layers'
import { PaletteScale } from '@/frontend/ui/palette-scale'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Colour scales of the visible layers. */
export function Legend() {
  const { layers } = useWorkspace()
  const visible = layers.items.filter((layer) => layer.visible).map((layer) => layer.id)
  // Arrows and animated wind share the same scale.
  const shown = visible.filter((id) => id !== 'wind' || !visible.includes('wind-particles'))
  if (shown.length === 0) return null

  return (
    <section
      aria-label="Légende"
      className="absolute bottom-7 left-3 max-h-[55%] w-56 overflow-y-auto rounded-lg bg-surface/95 px-3 py-2.5 shadow-float max-md:hidden"
    >
      <ul className="space-y-2.5">
        {shown.map((id) => {
          const { name, unit, ticks, domain, stops, drawing } = LAYERS[id]
          return (
            <li key={id}>
              <p className="flex justify-between text-xs">
                <span className="font-medium">{name}</span>
                <span className="text-ink-3">{unit}</span>
              </p>
              <PaletteScale stops={stops} domain={domain} drawing={drawing} ticks={ticks} className="mt-1" />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

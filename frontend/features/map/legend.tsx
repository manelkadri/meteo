'use client'

import { LAYERS } from '@/frontend/domain/layers'
import { PaletteScale } from '@/frontend/ui/palette-scale'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Colour scales of the visible layers. */
export function Legend() {
  const { layers, observed } = useWorkspace()
  const visible = layers.items.filter((layer) => layer.visible).map((layer) => layer.id)
  const clouds = visible.filter((id) => LAYERS[id].drawing === 'clouds')
  const shown = visible.filter((id) => {
    // Arrows and animated wind share the same scale. So do the three levels of clouds, and a photo has none.
    if (id === 'wind') return !visible.includes('wind-particles')
    if (clouds.includes(id)) return id === clouds[0] && !observed.sky
    // The value is written on each line.
    return LAYERS[id].drawing !== 'isolines'
  })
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
                <span className="font-medium">{id === clouds[0] && clouds.length > 1 ? 'Nuages' : name}</span>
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

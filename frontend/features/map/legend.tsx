'use client'

import { VIGILANCE_COLORS } from '@/frontend/domain/chart-colors'
import { LAYERS, isWind, layersIn, type LayerId } from '@/frontend/domain/layers'
import { useLanguage } from '@/frontend/language/language-context'
import { useTheme } from '@/frontend/theme/theme-context'
import { PaletteScale, ZoneSample } from '@/frontend/ui/palette-scale'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Colour scales of the visible layers. */
export function Legend() {
  const { layers, observed, flashes, alertLevels } = useWorkspace()
  const { text, layerUnit } = useLanguage()
  const { theme } = useTheme()
  const visible = layers.items.filter((layer) => layer.visible).map((layer) => layer.id)
  const clouds = visible.filter((id) => LAYERS[id].drawing === 'clouds')
  const winds = visible.filter(isWind)
  const shown = visible.filter((id) => {
    // Arrows and animated wind share the same scale. So do the three levels of clouds, and a photo has none.
    if (isWind(id)) return id === winds[0]
    if (clouds.includes(id)) return id === clouds[0] && !observed.data
    if (id === 'lightning') return flashes.data !== null
    if (id === 'vigilance') return alertLevels.length > 0
    // The value is written on each line.
    return LAYERS[id].drawing !== 'isolines'
  })
  if (shown.length === 0) return null

  /** One scale can stand for several layers. */
  const nameOf = (id: LayerId) => {
    if (isWind(id)) return text.map.windAt(text.windHeights[layers.windHeight])
    return id === clouds[0] && clouds.length > 1 ? text.map.clouds : text.layers[id].name
  }

  return (
    <section
      aria-label={text.map.legend}
      className="absolute bottom-7 left-3 max-h-[55%] w-56 overflow-y-auto rounded-lg bg-surface/95 px-3 py-2.5 shadow-float max-md:hidden"
    >
      <ul className="space-y-2.5">
        {shown.map((id) => (
          <li key={id}>
            <p className="flex justify-between text-xs">
              <span className="font-medium">{nameOf(id)}</span>
              <span className="text-ink-3">{layerUnit(id)}</span>
            </p>
            {id === 'vigilance' ? (
              <p className="mt-1 flex gap-4 text-2xs text-ink-2">
                {alertLevels.map((level) => (
                  <span key={level} className="flex items-center gap-1.5">
                    <ZoneSample color={VIGILANCE_COLORS[level]} className="h-3 w-5" />
                    {text.alerts.levels[level]}
                  </span>
                ))}
              </p>
            ) : (
              <PaletteScale palette={layersIn(theme)[id]} className="mt-1" />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

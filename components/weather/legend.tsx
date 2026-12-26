'use client'

import { LAYERS, type LayerState } from '@/lib/weather/catalog'
import { layerGradient, layerHasAlpha } from '@/lib/weather/palette'
import { fmt } from '@/lib/weather/time'

interface LegendProps {
  layers: LayerState[]
}

const ALPHA_BACKDROP =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.14) 0 3px, rgba(255,255,255,0.04) 3px 6px), #24333d'

export function Legend({ layers }: LegendProps) {
  const visible = layers.filter((layer) => layer.visible)

  return (
    <section
      aria-label="Légende des couches actives"
      className="absolute bottom-11 left-3 z-10 w-[238px] rounded-lg border border-hairline bg-panel/90 p-3 shadow-xl backdrop-blur-md"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Légende</h2>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground/80">
          {visible.length} couche{visible.length > 1 ? 's' : ''}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Aucune couche active. Activez une couche météo dans le panneau de gauche pour l’afficher sur la carte.
        </p>
      ) : (
        <ul className="mc-scroll max-h-[342px] space-y-2.5 overflow-y-auto pr-0.5">
          {visible.map((layer) => {
            const def = LAYERS[layer.id]
            return (
              <li key={layer.id}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[11.5px] font-medium leading-tight text-foreground">
                    {def.name}
                  </span>
                  <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground">{def.unit}</span>
                </div>
                <div
                  className="mt-1 h-2.5 overflow-hidden rounded-[3px] border border-black/50"
                  style={layerHasAlpha(def) ? { backgroundImage: ALPHA_BACKDROP } : undefined}
                >
                  <div className="h-full w-full" style={{ backgroundImage: layerGradient(def) }} />
                </div>
                <div className="mt-0.5 flex justify-between font-mono text-[9px] tabular-nums text-muted-foreground">
                  {def.ticks.map((tick) => (
                    <span key={tick}>{fmt(tick, 0)}</span>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

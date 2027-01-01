'use client'

import { fieldAt, sampleField } from '@/frontend/domain/grid'
import { LAYERS, isWind, variableOf, type LayerId } from '@/frontend/domain/layers'
import { isAlert } from '@/frontend/domain/vigilance'
import { VigilanceLines } from '@/frontend/features/alerts/vigilance-lines'
import { useLanguage } from '@/frontend/language/language-context'
import { useMediaQuery } from '@/frontend/ui/use-media-query'
import { useCursor } from '@/frontend/workspace/cursor-store'
import { useWorkspace } from '@/frontend/workspace/workspace-context'

/** Pixels between the pointer and the bubble. */
const GAP = 14
/** Room that the bubble needs, in pixels. Without it, it goes to the other side of the pointer. */
const ROOM = { width: 260, height: 180 }

/**
 * What the visible layers say under the pointer, in figures. It follows a mouse: a finger would hide it, and a tap
 * gives the card of the place.
 */
export function CursorReading() {
  return useMediaQuery('(hover: hover)') ? <Reading /> : null
}

function Reading() {
  const { layers, forecast, timeline, land, warnings } = useWorkspace()
  const { text, formatLayerValue, formatQuantity } = useLanguage()
  const cursor = useCursor()
  if (!cursor?.pixel) return null
  const { lng, lat, pixel } = cursor

  /** Between the points of the forecast, an estimate, like the colours. */
  function valueOf(id: LayerId): number | null {
    const variable = variableOf(id, layers.windHeight)
    const at = variable && fieldAt(forecast.grids, variable, timeline.time)
    if (!at || !at.field || (LAYERS[id].seaOnly && land?.(lng, lat))) return null
    const value = sampleField(at.grid, at.field, at.timeIndex, lng, lat)
    return Number.isNaN(value) ? null : value
  }

  const visible = layers.items.filter((layer) => layer.visible).map(({ id }) => id)
  const wind = visible.find(isWind)
  const temperature = visible.includes('temperature') ? valueOf('temperature') : null
  const others = visible.flatMap((id) => {
    // Arrows and animated wind are the same wind. The clouds can be a photo, which has no figures.
    if (id === 'temperature' || LAYERS[id].drawing === 'clouds' || (isWind(id) && id !== wind)) return []
    const value = valueOf(id)
    return value === null ? [] : [{ id, name: text.layers[isWind(id) ? 'wind' : id].name, value }]
  })
  const alerts = visible.includes('vigilance') ? warnings.warningsAt(lng, lat).filter(isAlert) : []
  if (temperature === null && others.length === 0 && alerts.length === 0) return null

  const x = pixel.right < ROOM.width ? `calc(-100% - ${GAP}px)` : `${GAP}px`
  const y = pixel.bottom < ROOM.height ? `calc(-100% - ${GAP}px)` : `${GAP}px`
  return (
    <div
      aria-hidden
      style={{ left: pixel.x, top: pixel.y, transform: `translate(${x}, ${y})` }}
      className="pointer-events-none absolute w-max max-w-60 rounded-lg bg-surface/95 px-2.5 py-1.5 text-xs tabular-nums shadow-float"
    >
      {temperature !== null && (
        <p className="text-lg font-semibold tracking-tight">≈ {formatQuantity(temperature, '°C')}</p>
      )}
      {others.length > 0 && (
        <dl className="grid grid-cols-[auto_auto] gap-x-3">
          {others.map(({ id, name, value }) => (
            <div key={id} className="contents">
              <dt className="text-ink-2">{name}</dt>
              <dd className="whitespace-nowrap text-right font-medium">{formatLayerValue(id, value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <VigilanceLines warnings={alerts} className="mt-0.5" />
    </div>
  )
}

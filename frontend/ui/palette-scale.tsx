import clsx from 'clsx'
import { ArrowRight, ChevronsRight, Cloud, Snowflake } from 'lucide-react'
import type { LayerDef } from '@/frontend/domain/layers'
import {
  isSymbol,
  paletteGradient,
  positionIn,
  rgbaCss,
  samplePalette,
  symbolSize,
  type SymbolDrawing,
} from '@/frontend/domain/palette'
import { useLanguage } from '@/frontend/language/language-context'

/** What is needed to draw a sample: a layer, or a simple colour scale. */
type Palette = Pick<LayerDef, 'stops' | 'domain'> & Partial<Pick<LayerDef, 'drawing' | 'dashed' | 'edge'>>

/** Sample of a layer, drawn as on the map, from the lowest value to the highest. */
export function PaletteBar({ palette, symbols = 3, className }: { palette: Palette; symbols?: number; className?: string }) {
  const { stops, domain, drawing = 'fill', dashed, edge } = palette
  if (drawing === 'isolines') {
    return (
      <svg
        aria-hidden
        viewBox="0 0 20 12"
        className={className}
        fill="none"
        stroke={rgbaCss(stops[0].rgba)}
        strokeWidth={1.4}
        strokeDasharray={dashed ? '3 2' : undefined}
      >
        <path d="M0 3.5 C6 0.5 13 0.5 20 4 M0 7.5 C6 4.5 13 4.5 20 8 M0 11.5 C6 8.5 13 8.5 20 12" />
      </svg>
    )
  }
  if (drawing === 'fill' || drawing === 'trails') {
    return (
      <span
        aria-hidden
        className={clsx('block', drawing === 'trails' ? 'wedge' : 'rounded-[3px]', className)}
        style={{ backgroundImage: paletteGradient(stops, domain) }}
      />
    )
  }
  return (
    <span aria-hidden className={clsx('flex items-center justify-between', className)}>
      {Array.from({ length: symbols }, (_, index) => {
        const value = domain[0] + ((domain[1] - domain[0]) * (index + 0.5)) / symbols
        const color = rgbaCss(samplePalette(stops, value))
        const position = positionIn(domain, value)
        if (drawing === 'arrows') return <ArrowRight key={index} color={color} size={6 + 4 * position} strokeWidth={4} />
        if (drawing === 'clouds') return <Cloud key={index} color={color} fill="#ffffff" size={6 + 7 * position} strokeWidth={2.5} />
        return isSymbol(drawing) ? (
          <Symbol key={index} drawing={drawing} color={color} size={symbolSize(drawing, position)} edge={edge} />
        ) : null
      })}
    </span>
  )
}

interface SymbolProps {
  drawing: SymbolDrawing
  color: string
  /** From 0 to 1. */
  size: number
  edge?: string
}

function Symbol({ drawing, color, size, edge }: SymbolProps) {
  switch (drawing) {
    case 'dots':
      return <span className="rounded-full" style={{ backgroundColor: color, width: 7 * size, height: 7 * size }} />
    case 'streaks':
      return (
        <span className="rotate-[25deg] rounded-full" style={{ backgroundColor: color, width: 2.5 * size, height: 10 * size }} />
      )
    case 'flakes':
      return <Snowflake color={color} size={11 * size} strokeWidth={3} />
    case 'chevrons':
      return <ChevronsRight color={color} size={12 * size} strokeWidth={4} />
    case 'mist':
      return (
        <svg viewBox="0 0 10 10" width={10 * size} height={10 * size} stroke={color} strokeWidth={1.5} strokeLinecap="round">
          <path d="M2 2h6M1 5h8M2 8h6" />
        </svg>
      )
    case 'bolts':
      return (
        <svg viewBox="0 0 10 12" width={9 * size} height={11 * size} fill={color} stroke={edge} strokeLinejoin="round">
          <path d="M6 1 2.2 6.8h2.5L4 11l3.8-6H5.3Z" />
        </svg>
      )
  }
}

/** Sample of a scale with its graduations at their exact position. */
export function PaletteScale({
  palette,
  className,
}: {
  palette: Palette & Pick<LayerDef, 'ticks' | 'perUnit'>
  className?: string
}) {
  const { formatNumber } = useLanguage()
  const { domain, ticks, perUnit = 1 } = palette
  const [min, max] = domain
  return (
    <div className={className}>
      <PaletteBar palette={palette} symbols={16} className="h-2" />
      <div className="relative mt-0.5 h-3.5 text-2xs tabular-nums text-ink-2">
        {ticks.map((tick) => {
          const position = ((tick - min) / (max - min)) * 100
          const shift = position < 3 ? 0 : position > 97 ? -100 : -50
          return (
            <span key={tick} className="absolute" style={{ left: `${position}%`, transform: `translateX(${shift}%)` }}>
              {formatNumber(tick / perUnit)}
            </span>
          )
        })}
      </div>
    </div>
  )
}

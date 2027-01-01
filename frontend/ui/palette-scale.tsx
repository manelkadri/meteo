import clsx from 'clsx'
import { ArrowRight, ChevronsRight, Cloud, Snowflake, Sun } from 'lucide-react'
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
  if (drawing === 'zones') {
    return (
      <span aria-hidden className={clsx('flex gap-px', className)}>
        {stops.map(({ value, rgba }) => (
          <ZoneSample key={value} color={rgbaCss(rgba)} className="min-w-0 flex-1" />
        ))}
      </span>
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

/** Striped like the zones of the map. */
export function ZoneSample({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={clsx('block rounded-[2px]', className)}
      style={{
        backgroundImage: `repeating-linear-gradient(45deg, ${color} 0 1.5px, transparent 1.5px 4px)`,
        backgroundColor: `color-mix(in srgb, ${color} 30%, transparent)`,
        boxShadow: `inset 0 0 0 1px ${color}`,
      }}
    />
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
    case 'crests':
      return (
        <svg
          viewBox="0 0 10 10"
          width={11 * size}
          height={11 * size}
          fill="none"
          stroke={color}
          strokeWidth={1.7}
          strokeLinecap="round"
        >
          <path d="M1.5 1Q5.5 5 1.5 9M5.5 1Q9.5 5 5.5 9" />
        </svg>
      )
    case 'mist':
      return (
        <svg viewBox="0 0 10 10" width={10 * size} height={10 * size} stroke={color} strokeWidth={1.5} strokeLinecap="round">
          <path d="M2 2h6M1 5h8M2 8h6" />
        </svg>
      )
    case 'bolts':
      return (
        <svg viewBox="0 0 10 12" width={9 * size} height={11 * size} fill={color} stroke={edge} strokeLinejoin="round" className="dark:stroke-none">
          <path d="M6 1 2.2 6.8h2.5L4 11l3.8-6H5.3Z" />
        </svg>
      )
    case 'hexagons':
      return (
        <svg viewBox="0 0 10 10" width={10 * size} height={10 * size} fill={color}>
          <path d="M5 .5 9 2.75v4.5L5 9.5 1 7.25v-4.5Z" />
        </svg>
      )
    case 'suns':
      return <Sun color={color} fill={color} size={12 * size} strokeWidth={3.5} />
    case 'flowers':
      return (
        <svg viewBox="0 0 10 10" width={11 * size} height={11 * size} fill={color}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <circle key={angle} cx={5} cy={2.5} r={1.9} transform={`rotate(${angle} 5 5)`} />
          ))}
          <circle cx={5} cy={5} r={1.3} fill="#ffffff" />
        </svg>
      )
  }
}

/** Sample of a scale with its graduations at their exact position. */
export function PaletteScale({
  palette,
  className,
}: {
  palette: Palette & Pick<LayerDef, 'ticks' | 'perUnit' | 'named'>
  className?: string
}) {
  const { formatNumber, stepName } = useLanguage()
  const { domain, ticks, perUnit = 1, named } = palette
  const [min, max] = domain
  return (
    <div className={className}>
      <PaletteBar palette={palette} symbols={16} className="h-2" />
      <div className="relative mt-0.5 h-3.5 text-2xs tabular-nums text-ink-2">
        {ticks.map((tick) => {
          const position = ((tick - min) / (max - min)) * 100
          const shift = position < 3 ? 0 : position > 97 ? -100 : -50
          return (
            <span
              key={tick}
              className="absolute whitespace-nowrap"
              style={{ left: `${position}%`, transform: `translateX(${shift}%)` }}
            >
              {named ? stepName(tick) : formatNumber(tick / perUnit)}
            </span>
          )
        })}
      </div>
    </div>
  )
}

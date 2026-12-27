import clsx from 'clsx'
import { ArrowRight, Cloud } from 'lucide-react'
import { formatNumber } from '@/frontend/domain/format'
import type { ColorStop, LayerDrawing } from '@/frontend/domain/layers'
import { paletteGradient, positionIn, rgbaCss, samplePalette, symbolSize } from '@/frontend/domain/palette'

interface PaletteProps {
  stops: ColorStop[]
  domain: [number, number]
  drawing?: LayerDrawing
  className?: string
}

/** Sample of a layer, drawn as on the map, from the lowest value to the highest. */
export function PaletteBar({ stops, domain, drawing = 'fill', symbols = 3, className }: PaletteProps & { symbols?: number }) {
  if (drawing !== 'fill' && drawing !== 'trails') {
    return (
      <span aria-hidden className={clsx('flex items-center justify-between', className)}>
        {Array.from({ length: symbols }, (_, index) => {
          const value = domain[0] + ((domain[1] - domain[0]) * (index + 0.5)) / symbols
          const color = rgbaCss(samplePalette(stops, value))
          const position = positionIn(domain, value)
          if (drawing === 'arrows') return <ArrowRight key={index} color={color} size={6 + 4 * position} strokeWidth={4} />
          if (drawing === 'clouds') return <Cloud key={index} color={color} fill="#ffffff" size={6 + 7 * position} strokeWidth={2.5} />
          const size = symbolSize(drawing, position)
          return drawing === 'dots' ? (
            <span key={index} className="rounded-full" style={{ backgroundColor: color, width: 7 * size, height: 7 * size }} />
          ) : (
            <span
              key={index}
              className="rotate-[25deg] rounded-full"
              style={{ backgroundColor: color, width: 2.5 * size, height: 10 * size }}
            />
          )
        })}
      </span>
    )
  }

  return (
    <span
      aria-hidden
      className={clsx('block', drawing === 'trails' ? 'wedge' : 'rounded-[3px]', className)}
      style={{ backgroundImage: paletteGradient(stops, domain) }}
    />
  )
}

/** Colour bar with its graduations at their exact position. */
export function PaletteScale({ stops, domain, drawing, ticks, className }: PaletteProps & { ticks: number[] }) {
  const [min, max] = domain
  return (
    <div className={className}>
      <PaletteBar stops={stops} domain={domain} drawing={drawing} symbols={16} className="h-2" />
      <div className="relative mt-0.5 h-3.5 text-2xs tabular-nums text-ink-2">
        {ticks.map((tick) => {
          const position = ((tick - min) / (max - min)) * 100
          const shift = position < 3 ? 0 : position > 97 ? -100 : -50
          return (
            <span key={tick} className="absolute" style={{ left: `${position}%`, transform: `translateX(${shift}%)` }}>
              {formatNumber(tick)}
            </span>
          )
        })}
      </div>
    </div>
  )
}

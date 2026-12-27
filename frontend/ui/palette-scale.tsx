import clsx from 'clsx'
import { formatNumber } from '@/frontend/domain/format'
import type { ColorStop } from '@/frontend/domain/layers'
import { paletteGradient } from '@/frontend/domain/palette'

interface PaletteProps {
  stops: ColorStop[]
  domain: [number, number]
  className?: string
}

/** Colours of a layer. A checkerboard shows through the translucent palettes. */
export function PaletteBar({ stops, domain, className }: PaletteProps) {
  const translucent = stops.some((stop) => stop.rgba[3] < 1)
  return (
    <span aria-hidden className={clsx('block overflow-hidden rounded-[3px]', translucent && 'checkerboard', className)}>
      <span className="block size-full" style={{ backgroundImage: paletteGradient(stops, domain) }} />
    </span>
  )
}

/** Colour bar with its graduations at their exact position. */
export function PaletteScale({ stops, domain, ticks, className }: PaletteProps & { ticks: number[] }) {
  const [min, max] = domain
  return (
    <div className={className}>
      <PaletteBar stops={stops} domain={domain} className="h-2" />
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

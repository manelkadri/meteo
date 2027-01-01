import type { ColorStop, LayerDrawing } from './layers'

export type Rgba = [number, number, number, number]

export function samplePalette(stops: ColorStop[], value: number): Rgba {
  if (!Number.isFinite(value)) return [0, 0, 0, 0]
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (value <= first.value) return first.rgba
  if (value >= last.value) return last.rgba

  let lo = 0
  let hi = stops.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (stops[mid].value <= value) lo = mid
    else hi = mid
  }
  const a = stops[lo]
  const b = stops[hi]
  const t = (value - a.value) / (b.value - a.value || 1)
  return [
    a.rgba[0] + (b.rgba[0] - a.rgba[0]) * t,
    a.rgba[1] + (b.rgba[1] - a.rgba[1]) * t,
    a.rgba[2] + (b.rgba[2] - a.rgba[2]) * t,
    a.rgba[3] + (b.rgba[3] - a.rgba[3]) * t,
  ]
}

export function rgbaCss([r, g, b, a]: Rgba): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Number(a.toFixed(3))})`
}

/** CSS gradient for legends and swatches, positioned across the domain of the layer. */
export function paletteGradient(stops: ColorStop[], domain: [number, number]): string {
  const [min, max] = domain
  const span = max - min || 1
  const parts = stops.map((stop) => {
    const position = Math.max(0, Math.min(100, ((stop.value - min) / span) * 100))
    return `${rgbaCss(stop.rgba)} ${position.toFixed(1)}%`
  })
  return `linear-gradient(to right, ${parts.join(', ')})`
}

/** Place of a value in the domain of its layer, from 0 to 1. */
export function positionIn([min, max]: [number, number], value: number): number {
  return Math.max(0, Math.min(1, (value - min) / (max - min)))
}

const SYMBOLS = [
  'dots',
  'streaks',
  'flakes',
  'chevrons',
  'crests',
  'mist',
  'bolts',
  'hexagons',
  'suns',
  'flowers',
] as const satisfies LayerDrawing[]
export type SymbolDrawing = (typeof SYMBOLS)[number]

export function isSymbol(drawing: LayerDrawing): drawing is SymbolDrawing {
  return (SYMBOLS as readonly LayerDrawing[]).includes(drawing)
}

/** From a barely visible symbol to the largest. Nothing below `threshold`. */
const growing = (position: number, threshold: number) => (position < threshold ? 0 : 0.4 + 0.6 * Math.sqrt(position))

/** Size of the symbol drawn for a value, from 0 (none) to 1. The map and its legend share it. */
export function symbolSize(symbol: SymbolDrawing, position: number): number {
  switch (symbol) {
    case 'dots':
      return position
    case 'chevrons':
      return Math.sqrt(position)
    // The less one sees, the larger.
    case 'mist':
      return growing(1 - position, 0.01)
    case 'bolts':
      return growing(position, 0.025)
    // There is always some air to speak of.
    case 'hexagons':
      return growing(position, 0)
    // Below an index of 0.5, the sun does nothing to the skin.
    case 'suns':
      return growing(position, 0.04)
    // Light rain and light snow already show. Below 0.1 mm/h of rain there is nothing to see.
    default:
      return growing(position, 0.0125)
  }
}

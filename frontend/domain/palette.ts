import type { ColorStop } from './layers'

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

export type SymbolDrawing = 'dots' | 'streaks' | 'flakes'

/** Size of the symbol drawn for a value, from 0 (none) to 1. The map and its legend share it. */
export function symbolSize(symbol: SymbolDrawing, position: number): number {
  if (symbol === 'dots') return position
  // Light rain and light snow already show. Below 0.1 mm/h of rain there is nothing to see.
  return position < 0.0125 ? 0 : 0.4 + 0.6 * Math.sqrt(position)
}

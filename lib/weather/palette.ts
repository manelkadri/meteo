import type { ColorStop, LayerDef } from './catalog'
import type { WeatherGrid } from './grid'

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

/** CSS gradient for legends and swatches, positioned across the layer domain. */
export function paletteGradient(stops: ColorStop[], domain: [number, number]): string {
  const [min, max] = domain
  const span = max - min || 1
  const parts = stops.map((s) => {
    const pos = Math.max(0, Math.min(100, ((s.value - min) / span) * 100))
    return `${rgbaCss(s.rgba)} ${pos.toFixed(1)}%`
  })
  return `linear-gradient(to right, ${parts.join(', ')})`
}

export function layerGradient(def: LayerDef): string {
  return paletteGradient(def.stops, def.domain)
}

export function layerHasAlpha(def: LayerDef): boolean {
  return def.stops.some((s) => s.rgba[3] < 1)
}

const PIXELS_PER_CELL = 16
/** Width of the alpha feather applied on the four edges of the sampled grid (fraction of the canvas). */
const EDGE_FEATHER_FRACTION = 0.07

export function rasterCanvasSize(cols: number, rows: number): { width: number; height: number } {
  return { width: cols * PIXELS_PER_CELL, height: rows * PIXELS_PER_CELL }
}

function featherFactor(position: number): number {
  const edge = Math.min(position, 1 - position)
  const t = Math.max(0, Math.min(1, edge / EDGE_FEATHER_FRACTION))
  return t * t * (3 - 2 * t)
}

/**
 * Bilinear interpolation of the gridded field onto a canvas, then palette lookup per pixel.
 * The palette is applied after interpolation so colour boundaries stay true to the values;
 * edges are feathered so the sampled grid never shows a hard rectangular border.
 */
export function renderRasterLayer(
  def: LayerDef,
  grid: WeatherGrid,
  timeIndex: number,
  canvas: HTMLCanvasElement,
): HTMLCanvasElement {
  const { cols, rows, cells, times } = grid
  const safeTime = Math.max(0, Math.min(times.length - 1, timeIndex))
  const width = cols * PIXELS_PER_CELL
  const height = rows * PIXELS_PER_CELL
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const image = ctx.createImageData(width, height)
  const out = image.data
  const data = grid.values[def.variable]
  const base = safeTime * cells

  const xIndex = new Int32Array(width)
  const xFrac = new Float32Array(width)
  const xFade = new Float32Array(width)
  for (let x = 0; x < width; x++) {
    const u = ((x + 0.5) / width) * (cols - 1)
    const i0 = Math.min(cols - 1, Math.floor(u))
    xIndex[x] = i0
    xFrac[x] = u - i0
    xFade[x] = featherFactor((x + 0.5) / width)
  }
  const yIndex = new Int32Array(height)
  const yFrac = new Float32Array(height)
  const yFade = new Float32Array(height)
  for (let y = 0; y < height; y++) {
    const v = ((y + 0.5) / height) * (rows - 1)
    const i0 = Math.min(rows - 1, Math.floor(v))
    yIndex[y] = i0
    yFrac[y] = v - i0
    yFade[y] = featherFactor((y + 0.5) / height)
  }

  for (let y = 0; y < height; y++) {
    const r0 = yIndex[y]
    const r1 = Math.min(rows - 1, r0 + 1)
    const fy = yFrac[y]
    const fadeY = yFade[y]
    if (fadeY <= 0.003) continue
    const row0 = base + r0 * cols
    const row1 = base + r1 * cols
    for (let x = 0; x < width; x++) {
      const c0 = xIndex[x]
      const c1 = Math.min(cols - 1, c0 + 1)
      const fx = xFrac[x]
      const v00 = data[row0 + c0]
      const v10 = data[row0 + c1]
      const v01 = data[row1 + c0]
      const v11 = data[row1 + c1]
      if (!Number.isFinite(v00) || !Number.isFinite(v10) || !Number.isFinite(v01) || !Number.isFinite(v11)) {
        continue
      }
      const top = v00 + (v10 - v00) * fx
      const bottom = v01 + (v11 - v01) * fx
      const value = top + (bottom - top) * fy
      const [r, g, b, a] = samplePalette(def.stops, value)
      const alpha = a * fadeY * xFade[x]
      if (alpha <= 0.003) continue
      const idx = (y * width + x) * 4
      out[idx] = r
      out[idx + 1] = g
      out[idx + 2] = b
      out[idx + 3] = alpha * 255
    }
  }

  ctx.putImageData(image, 0, 0)
  return canvas
}

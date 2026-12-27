import type { ColorStop, LayerDef } from './layers'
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

const LOOKUP_SIZE = 1024
const lookups = new Map<LayerDef, Uint8ClampedArray>()

/** Palette resolved once per layer, so that drawing a field is a table lookup per pixel. */
function lookupFor(def: LayerDef): Uint8ClampedArray {
  let table = lookups.get(def)
  if (!table) {
    table = new Uint8ClampedArray(LOOKUP_SIZE * 4)
    const [min, max] = def.domain
    for (let i = 0; i < LOOKUP_SIZE; i++) {
      const [r, g, b, a] = samplePalette(def.stops, min + ((max - min) * i) / (LOOKUP_SIZE - 1))
      table.set([r, g, b, a * 255], i * 4)
    }
    lookups.set(def, table)
  }
  return table
}

const PIXELS_PER_CELL = 16
/** Width of the alpha feather on the four edges, as a fraction of the image. */
const EDGE_FEATHER = 0.07

function featherAt(position: number): number {
  const t = Math.min(1, Math.min(position, 1 - position) / EDGE_FEATHER)
  return t * t * (3 - 2 * t)
}

function axisWeights(size: number, cells: number) {
  const index = new Int32Array(size)
  const fraction = new Float32Array(size)
  const fade = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const position = (i + 0.5) / size
    const cell = position * (cells - 1)
    index[i] = Math.floor(cell)
    fraction[i] = cell - index[i]
    fade[i] = featherAt(position)
  }
  return { index, fraction, fade }
}

/**
 * Draws a field onto a canvas: bilinear interpolation of the values, then palette lookup, so that
 * colour boundaries stay true to the numbers. Edges are feathered to hide the end of the grid.
 */
export function drawField(def: LayerDef, grid: WeatherGrid, timeIndex: number, canvas: HTMLCanvasElement): void {
  const { cols, rows } = grid
  const width = cols * PIXELS_PER_CELL
  const height = rows * PIXELS_PER_CELL
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return

  const image = context.createImageData(width, height)
  const pixels = image.data
  const field = grid.values[def.variable]
  const table = lookupFor(def)
  const [min, max] = def.domain
  const toLookup = (LOOKUP_SIZE - 1) / (max - min)
  const x = axisWeights(width, cols)
  const y = axisWeights(height, rows)
  const start = timeIndex * grid.cells

  for (let py = 0; py < height; py++) {
    const row = start + y.index[py] * cols
    const nextRow = y.index[py] < rows - 1 ? row + cols : row
    for (let px = 0; px < width; px++) {
      const col = x.index[px]
      const nextCol = Math.min(cols - 1, col + 1)
      const top = field[row + col] + (field[row + nextCol] - field[row + col]) * x.fraction[px]
      const bottom = field[nextRow + col] + (field[nextRow + nextCol] - field[nextRow + col]) * x.fraction[px]
      const value = top + (bottom - top) * y.fraction[py]
      // A missing corner makes the value NaN: leave the pixel transparent.
      if (Number.isNaN(value)) continue
      const entry = Math.max(0, Math.min(LOOKUP_SIZE - 1, Math.round((value - min) * toLookup))) * 4
      const target = (py * width + px) * 4
      pixels[target] = table[entry]
      pixels[target + 1] = table[entry + 1]
      pixels[target + 2] = table[entry + 2]
      pixels[target + 3] = table[entry + 3] * y.fade[py] * x.fade[px]
    }
  }
  context.putImageData(image, 0, 0)
}

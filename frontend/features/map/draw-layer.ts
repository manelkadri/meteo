import { sampleField, type WeatherGrid } from '@/frontend/domain/grid'
import type { LayerDef } from '@/frontend/domain/layers'
import { positionIn, rgbaCss, samplePalette, symbolSize, type SymbolDrawing } from '@/frontend/domain/palette'
import { drawIsolines } from './isolines'
import { fadeAt, latitudeAt, mercatorX, mercatorY } from '@/frontend/domain/projection'

/** Draws one layer over the whole grid. The map then stretches the image between its four corners. */
export function drawLayer(def: LayerDef, grid: WeatherGrid, timeIndex: number, canvas: HTMLCanvasElement): void {
  const { drawing } = def
  if (drawing === 'dots' || drawing === 'streaks' || drawing === 'flakes') drawSymbols(def, drawing, grid, timeIndex, canvas)
  else if (drawing === 'isolines') drawLines(def, grid, timeIndex, canvas)
  else drawFill(def, grid, timeIndex, canvas)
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

const FILL_PIXELS_PER_CELL = 16

/** For each pixel of an axis: the cell it falls in, how far inside it, and the fade of the edges. */
function axisWeights(size: number, cells: number, toCell: (position: number) => number) {
  const index = new Int32Array(size)
  const fraction = new Float32Array(size)
  const fade = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    const position = (i + 0.5) / size
    const cell = toCell(position) * (cells - 1)
    index[i] = Math.floor(cell)
    fraction[i] = cell - index[i]
    fade[i] = fadeAt(position)
  }
  return { index, fraction, fade }
}

/** Values are interpolated before the palette is applied, so that colour boundaries stay true to the numbers. */
function drawFill(def: LayerDef, grid: WeatherGrid, timeIndex: number, canvas: HTMLCanvasElement) {
  const { cols, rows, north, south } = grid
  const width = cols * FILL_PIXELS_PER_CELL
  const height = rows * FILL_PIXELS_PER_CELL
  const context = prepare(canvas, width, height)
  if (!context) return

  const image = context.createImageData(width, height)
  const pixels = image.data
  const field = grid.values[def.variable]
  const table = lookupFor(def)
  const [min, max] = def.domain
  const toLookup = (LOOKUP_SIZE - 1) / (max - min)
  const x = axisWeights(width, cols, (position) => position)
  const y = axisWeights(height, rows, (position) => (north - latitudeAt(grid, position)) / (north - south))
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

/** Sharp enough for a dense screen, whatever the zoom before the next grid arrives. */
const SYMBOL_PIXELS_PER_CELL = 144
/** Fine enough to read the layers below between the symbols. */
const SYMBOLS_PER_CELL: Record<SymbolDrawing, number> = { dots: 10, streaks: 7, flakes: 6 }
/** On every symbol, to stand out on dark backgrounds such as the aerial photo. */
const EDGE_COLOR = 'rgba(255, 255, 255, 0.8)'

/** Canvas at the scale of the symbols, the same on both axes: dots stay round. */
function prepareSharp({ west, east, north, south, cols }: WeatherGrid, canvas: HTMLCanvasElement) {
  const width = (cols - 1) * SYMBOL_PIXELS_PER_CELL
  const height = Math.round((width * (mercatorY(south) - mercatorY(north))) / (mercatorX(east) - mercatorX(west)))
  return prepare(canvas, width, height)
}

/** Lines of equal value, faded on the edges like the other layers. */
function drawLines(def: LayerDef, grid: WeatherGrid, timeIndex: number, canvas: HTMLCanvasElement) {
  const context = prepareSharp(grid, canvas)
  if (!context) return
  const { width, height } = canvas
  drawIsolines(context, grid, grid.values[def.variable], timeIndex, rgbaCss(def.stops[0].rgba))
  context.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [width, 0],
    [0, height],
  ]) {
    const mask = context.createLinearGradient(0, 0, x, y)
    for (let i = 0; i <= 20; i++) mask.addColorStop(i / 20, `rgba(0, 0, 0, ${fadeAt(i / 20)})`)
    context.fillStyle = mask
    context.fillRect(0, 0, width, height)
  }
  context.globalCompositeOperation = 'source-over'
}

/** Symbols that grow with the value. They leave the layers below visible between them. */
function drawSymbols(
  def: LayerDef,
  symbol: SymbolDrawing,
  grid: WeatherGrid,
  timeIndex: number,
  canvas: HTMLCanvasElement,
) {
  const { west, east } = grid
  const context = prepareSharp(grid, canvas)
  if (!context) return
  const { width, height } = canvas

  const field = grid.values[def.variable]
  const spacing = SYMBOL_PIXELS_PER_CELL / SYMBOLS_PER_CELL[symbol]
  const rowHeight = spacing * 0.866
  context.lineCap = 'round'
  for (let row = 0; row * rowHeight < height; row++) {
    const y = (row + 0.5) * rowHeight
    const lat = latitudeAt(grid, y / height)
    for (let x = row % 2 ? spacing : spacing / 2; x < width; x += spacing) {
      const value = sampleField(grid, field, timeIndex, west + ((east - west) * x) / width, lat)
      const size = symbolSize(symbol, positionIn(def.domain, value)) * fadeAt(x / width) * fadeAt(y / height)
      if (!(size > 0.04)) continue
      const color = rgbaCss(samplePalette(def.stops, value))
      SYMBOLS[symbol](context, x, y, size * spacing, color)
    }
  }
}

function drawDot(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  context.beginPath()
  context.arc(x, y, size * 0.27, 0, 2 * Math.PI)
  context.lineWidth = size * 0.14
  context.strokeStyle = EDGE_COLOR
  context.stroke()
  context.fillStyle = color
  context.fill()
}

/** Slanted like falling rain. */
function drawStreak(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  context.beginPath()
  context.moveTo(x + size * 0.2, y - size * 0.42)
  context.lineTo(x - size * 0.2, y + size * 0.42)
  context.lineWidth = size * 0.4
  context.strokeStyle = EDGE_COLOR
  context.stroke()
  context.lineWidth = size * 0.22
  context.strokeStyle = color
  context.stroke()
}

/** Six branches. */
function drawFlake(context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  context.beginPath()
  for (let branch = 0; branch < 3; branch++) {
    const [dx, dy] = [Math.sin((branch * Math.PI) / 3) * size * 0.36, Math.cos((branch * Math.PI) / 3) * size * 0.36]
    context.moveTo(x - dx, y - dy)
    context.lineTo(x + dx, y + dy)
  }
  context.lineWidth = size * 0.26
  context.strokeStyle = EDGE_COLOR
  context.stroke()
  context.lineWidth = size * 0.12
  context.strokeStyle = color
  context.stroke()
}

const SYMBOLS = { dots: drawDot, streaks: drawStreak, flakes: drawFlake }

function prepare(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const context = canvas.getContext('2d')
  context?.clearRect(0, 0, width, height)
  return context
}

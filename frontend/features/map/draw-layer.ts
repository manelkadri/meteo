import { sampleField, symbolStep, type FieldAtHour, type WeatherGrid } from '@/frontend/domain/grid'
import type { IsLand } from '@/frontend/domain/land'
import type { LayerDef } from '@/frontend/domain/layers'
import { clusterFlashes, type ObservedFlashes } from '@/frontend/domain/lightning'
import { isSymbol, positionIn, rgbaCss, samplePalette, symbolSize, type SymbolDrawing } from '@/frontend/domain/palette'
import { drawIsolines } from './isolines'
import { fadeAt, latitudeAt, mercatorX, mercatorY } from '@/frontend/domain/projection'
import type { GridVariable } from '@/shared/forecast'
import type { BBox } from '@/shared/grid'

type Context = CanvasRenderingContext2D

/** An empty image, for an hour without data. */
export function clearLayer(canvas: HTMLCanvasElement) {
  prepare(canvas, 1, 1)
}

/** Draws one layer over the whole grid. The map then stretches the image between its four corners. */
export function drawLayer(
  def: LayerDef,
  { grid, field, timeIndex }: FieldAtHour,
  canvas: HTMLCanvasElement,
  /** Where a layer of the sea has nothing to show. */
  land: IsLand | null,
): void {
  if (!field) clearLayer(canvas)
  else if (isSymbol(def.drawing)) drawSymbols(def, def.drawing, grid, field, timeIndex, canvas, def.seaOnly ? land : null)
  else if (def.drawing === 'isolines') drawLines(def, grid, field, timeIndex, canvas)
  else drawFill(def, grid, field, timeIndex, canvas)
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
function drawFill(
  def: LayerDef,
  grid: WeatherGrid,
  field: Float32Array,
  timeIndex: number,
  canvas: HTMLCanvasElement,
) {
  const { cols, rows, north, south } = grid
  const width = cols * FILL_PIXELS_PER_CELL
  const height = rows * FILL_PIXELS_PER_CELL
  const context = prepare(canvas, width, height)
  if (!context) return

  const image = context.createImageData(width, height)
  const pixels = image.data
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
const SYMBOLS_PER_CELL: Record<SymbolDrawing, number> = {
  dots: 10,
  streaks: 7,
  flakes: 6,
  chevrons: 4.5,
  crests: 3.5,
  mist: 5,
  bolts: 5,
  hexagons: 7,
  suns: 4,
  flowers: 5,
}
/** On every dark symbol, to stand out on dark backgrounds such as the aerial photo. */
const EDGE_COLOR = 'rgba(255, 255, 255, 0.8)'

/** Canvas at the scale of the symbols, the same on both axes: dots stay round. `cells` is its width in cells. */
function prepareSharp({ west, east, north, south }: BBox, cells: number, canvas: HTMLCanvasElement) {
  const width = Math.round(cells * SYMBOL_PIXELS_PER_CELL)
  const height = Math.round((width * (mercatorY(south) - mercatorY(north))) / (mercatorX(east) - mercatorX(west)))
  return prepare(canvas, width, height)
}

const symbolCells = (grid: WeatherGrid) => (grid.cols - 1) / symbolStep(grid)

/** Lines of equal value, faded on the edges like the other layers. */
function drawLines(
  def: LayerDef,
  grid: WeatherGrid,
  field: Float32Array,
  timeIndex: number,
  canvas: HTMLCanvasElement,
) {
  const context = prepareSharp(grid, symbolCells(grid), canvas)
  if (!context) return
  const { width, height } = canvas
  drawIsolines(context, grid, field, timeIndex, {
    color: rgbaCss(def.stops[0].rgba),
    edge: def.edge ?? EDGE_COLOR,
    dashed: def.dashed,
  })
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

/** Sizes and colours drawn in advance for each layer. */
const STAMPS = 40
/** Room for a symbol and its outline, in symbols. */
const STAMP_BOX = 1.3

interface Stamps {
  /** The symbols side by side, from the lowest value to the highest. */
  image: HTMLCanvasElement
  /** Side of the square of each one, in pixels. */
  box: number
  sizes: number[]
}

const stampsByLayer = new Map<LayerDef, Stamps>()

/**
 * Each symbol is drawn once, then stamped where it is needed: thousands of paths at every hour would stall the
 * graphics card during the playback.
 */
function stampsFor(def: LayerDef, symbol: SymbolDrawing, spacing: number): Stamps {
  let stamps = stampsByLayer.get(def)
  if (!stamps) {
    const box = Math.ceil(spacing * STAMP_BOX)
    const image = document.createElement('canvas')
    const context = prepare(image, box * (STAMPS + 1), box)
    const [min, max] = def.domain
    // The smallest are drawn larger than needed: they stay sharp once reduced.
    const sizes = Array.from({ length: STAMPS + 1 }, (_, step) => Math.max(0.3, symbolSize(symbol, step / STAMPS)))
    if (context) {
      context.lineCap = 'round'
      sizes.forEach((size, step) => {
        const color = rgbaCss(samplePalette(def.stops, min + ((max - min) * step) / STAMPS))
        SYMBOLS[symbol](context, (step + 0.5) * box, box / 2, size * spacing, color, def.edge ?? EDGE_COLOR)
      })
    }
    stamps = { image, box, sizes }
    stampsByLayer.set(def, stamps)
  }
  return stamps
}

/** Symbols turned to where the gust or the wave goes. Both directions say where it comes from. */
const TURNED_BY: Partial<Record<SymbolDrawing, GridVariable>> = {
  chevrons: 'wind_direction_10m',
  crests: 'wave_direction',
}

/** Symbols that grow with the value. They leave the layers below visible between them. */
function drawSymbols(
  def: LayerDef,
  symbol: SymbolDrawing,
  grid: WeatherGrid,
  field: Float32Array,
  timeIndex: number,
  canvas: HTMLCanvasElement,
  isHidden: IsLand | null,
) {
  const { west, east } = grid
  const context = prepareSharp(grid, symbolCells(grid), canvas)
  if (!context) return
  const { width, height } = canvas

  const turnedBy = TURNED_BY[symbol]
  const directions = turnedBy && grid.values[turnedBy]
  const spacing = SYMBOL_PIXELS_PER_CELL / SYMBOLS_PER_CELL[symbol]
  const rowHeight = spacing * 0.866
  const { image, box, sizes } = stampsFor(def, symbol, spacing)
  for (let row = 0; row * rowHeight < height; row++) {
    const y = (row + 0.5) * rowHeight
    const lat = latitudeAt(grid, y / height)
    for (let x = row % 2 ? spacing : spacing / 2; x < width; x += spacing) {
      const lng = west + ((east - west) * x) / width
      const position = positionIn(def.domain, sampleField(grid, field, timeIndex, lng, lat))
      const size = symbolSize(symbol, position) * fadeAt(x / width) * fadeAt(y / height)
      if (!(size > 0.04) || isHidden?.(lng, lat)) continue
      const step = Math.round(position * STAMPS)
      const scale = size / sizes[step]
      const angle = directions ? sampleHeading(grid, directions, timeIndex, lng, lat) : 0
      const [across, down] = [Math.cos(angle) * scale, Math.sin(angle) * scale]
      context.setTransform(across, down, -down, across, x, y)
      context.drawImage(image, step * box, 0, box, box, -box / 2, -box / 2, box, box)
    }
  }
  context.resetTransform()
}

/** Where the wind or the wave goes, in radians from the east, clockwise. Neighbouring directions are averaged as vectors. */
function sampleHeading(grid: WeatherGrid, directions: Float32Array, timeIndex: number, lng: number, lat: number): number {
  const u = ((lng - grid.west) / (grid.east - grid.west)) * (grid.cols - 1)
  const v = ((grid.north - lat) / (grid.north - grid.south)) * (grid.rows - 1)
  const col = Math.max(0, Math.min(grid.cols - 2, Math.floor(u)))
  const row = Math.max(0, Math.min(grid.rows - 2, Math.floor(v)))
  let x = 0
  let y = 0
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    const direction = directions[timeIndex * grid.cells + (row + j) * grid.cols + col + i]
    const weight = Math.abs(1 - i - (u - col)) * Math.abs(1 - j - (v - row))
    // From the north (0°) means towards the bottom of the map.
    x -= weight * Math.sin((direction * Math.PI) / 180)
    y += weight * Math.cos((direction * Math.PI) / 180)
  }
  return Math.atan2(y, x)
}

/** A real flash stands out more than a risk. */
const FLASH_SCALE = 1.25

/** Bolts where the satellite saw lightning, larger where there was more. */
export function drawFlashes(def: LayerDef, flashes: ObservedFlashes, grid: WeatherGrid, canvas: HTMLCanvasElement) {
  const context = prepareSharp(flashes, symbolCells(grid), canvas)
  if (!context) return
  const { width, height } = canvas
  const size = SYMBOL_PIXELS_PER_CELL / SYMBOLS_PER_CELL.bolts
  context.lineJoin = 'round'
  for (const { x, y, count } of clusterFlashes(flashes, width / size)) {
    const scale = symbolSize('bolts', positionIn(def.domain, count)) * fadeAt(x) * fadeAt(y)
    if (!(scale > 0.04)) continue
    const color = rgbaCss(samplePalette(def.stops, count))
    drawBolt(context, x * width, y * height, scale * size * FLASH_SCALE, color, def.edge ?? EDGE_COLOR)
  }
}

function drawDot(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  context.beginPath()
  context.arc(x, y, size * 0.27, 0, 2 * Math.PI)
  context.lineWidth = size * 0.14
  context.strokeStyle = edge
  context.stroke()
  context.fillStyle = color
  context.fill()
}

/** Slanted like falling rain. */
function drawStreak(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  context.beginPath()
  context.moveTo(x + size * 0.2, y - size * 0.42)
  context.lineTo(x - size * 0.2, y + size * 0.42)
  context.lineWidth = size * 0.4
  context.strokeStyle = edge
  context.stroke()
  context.lineWidth = size * 0.22
  context.strokeStyle = color
  context.stroke()
}

/** Six branches. */
function drawFlake(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  context.beginPath()
  for (let branch = 0; branch < 3; branch++) {
    const [dx, dy] = [Math.sin((branch * Math.PI) / 3) * size * 0.36, Math.cos((branch * Math.PI) / 3) * size * 0.36]
    context.moveTo(x - dx, y - dy)
    context.lineTo(x + dx, y + dy)
  }
  context.lineWidth = size * 0.26
  context.strokeStyle = edge
  context.stroke()
  context.lineWidth = size * 0.12
  context.strokeStyle = color
  context.stroke()
}

/** Two passes over the same path: the edge, then the symbol. */
function strokeWithEdge(context: Context, path: Path2D, size: number, width: number, color: string, edge: string) {
  context.lineWidth = size * (width + 0.14)
  context.strokeStyle = edge
  context.stroke(path)
  context.lineWidth = size * width
  context.strokeStyle = color
  context.stroke(path)
}

/** Two chevrons that point to the east. */
function drawChevrons(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  const path = new Path2D()
  for (const shift of [-0.3, 0.06]) {
    path.moveTo(x + shift * size, y - 0.3 * size)
    path.lineTo(x + (shift + 0.27) * size, y)
    path.lineTo(x + shift * size, y + 0.3 * size)
  }
  context.lineJoin = 'round'
  strokeWithEdge(context, path, size, 0.13, color, edge)
}

/** Two crests, seen from above, that roll to the east. */
function drawCrests(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  const path = new Path2D()
  for (const shift of [-0.22, 0.03]) {
    path.moveTo(x + shift * size, y - 0.28 * size)
    path.quadraticCurveTo(x + (shift + 0.3) * size, y, x + shift * size, y + 0.28 * size)
  }
  strokeWithEdge(context, path, size * 0.75, 0.12, color, edge)
}

/** Three lines, the sign of the fog on weather maps. */
function drawMist(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  const path = new Path2D()
  for (const row of [-1, 0, 1]) {
    const reach = row === 0 ? 0.34 : 0.26
    path.moveTo(x - reach * size, y + row * 0.21 * size)
    path.lineTo(x + reach * size, y + row * 0.21 * size)
  }
  strokeWithEdge(context, path, size, 0.09, color, edge)
}

const BOLT = [
  [0.1, -0.5],
  [-0.28, 0.08],
  [-0.03, 0.08],
  [-0.1, 0.5],
  [0.28, -0.1],
  [0.03, -0.1],
]

function drawBolt(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  context.beginPath()
  for (const [dx, dy] of BOLT) context.lineTo(x + dx * size, y + dy * size)
  context.closePath()
  context.lineWidth = size * 0.16
  context.strokeStyle = edge
  context.stroke()
  context.fillStyle = color
  context.fill()
}

/** The cell of a beehive, the usual tile of a pollution map. */
function drawHexagon(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  context.beginPath()
  for (let corner = 0; corner < 6; corner++) {
    const angle = ((corner + 0.5) * Math.PI) / 3
    context.lineTo(x + Math.cos(angle) * size * 0.34, y + Math.sin(angle) * size * 0.34)
  }
  context.closePath()
  context.lineJoin = 'round'
  context.lineWidth = size * 0.14
  context.strokeStyle = edge
  context.stroke()
  context.fillStyle = color
  context.fill()
}

/** A disc and eight rays. */
function drawSun(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  const path = new Path2D()
  for (let ray = 0; ray < 8; ray++) {
    const [dx, dy] = [Math.cos((ray * Math.PI) / 4) * size, Math.sin((ray * Math.PI) / 4) * size]
    path.moveTo(x + dx * 0.33, y + dy * 0.33)
    path.lineTo(x + dx * 0.44, y + dy * 0.44)
  }
  path.moveTo(x + size * 0.13, y)
  path.arc(x, y, size * 0.13, 0, 2 * Math.PI)
  strokeWithEdge(context, path, size, 0.1, color, edge)
  context.fillStyle = color
  context.fill(path)
}

/** Five petals around a light heart. */
function drawFlower(context: Context, x: number, y: number, size: number, color: string, edge: string) {
  const petals = new Path2D()
  for (let petal = 0; petal < 5; petal++) {
    const angle = ((petal * 2) / 5 - 0.5) * Math.PI
    const [cx, cy] = [x + Math.cos(angle) * size * 0.23, y + Math.sin(angle) * size * 0.23]
    petals.moveTo(cx + size * 0.15, cy)
    petals.arc(cx, cy, size * 0.15, 0, 2 * Math.PI)
  }
  context.lineWidth = size * 0.12
  context.strokeStyle = edge
  context.stroke(petals)
  context.fillStyle = color
  context.fill(petals)
  context.beginPath()
  context.arc(x, y, size * 0.11, 0, 2 * Math.PI)
  context.fillStyle = '#ffffff'
  context.fill()
}

type DrawSymbol = (context: Context, x: number, y: number, size: number, color: string, edge: string) => void

const SYMBOLS: Record<SymbolDrawing, DrawSymbol> = {
  dots: drawDot,
  streaks: drawStreak,
  flakes: drawFlake,
  chevrons: drawChevrons,
  crests: drawCrests,
  mist: drawMist,
  bolts: drawBolt,
  hexagons: drawHexagon,
  suns: drawSun,
  flowers: drawFlower,
}

function prepare(canvas: HTMLCanvasElement, width: number, height: number): Context | null {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
  const context = canvas.getContext('2d')
  context?.clearRect(0, 0, width, height)
  return context
}

import type { WeatherGrid } from '@/frontend/domain/grid'
import { latitudeAt } from '@/frontend/domain/projection'

/** Points added between two points of the grid: enough for round curves. */
const STEPS = 8
/** One line every so many units, from the closest lines to the most distant. */
const INTERVALS = [1, 2, 4, 5, 10, 20, 50, 100, 200, 500, 1000]
/** More lines than this would hide the map. */
const MAX_LINES = 12
const LINE_WIDTH = 2.4
const DASHES = [14, 9]
const FONT = '600 19px Inter, system-ui, sans-serif'
/** Along a line, in pixels. */
const LABEL_SPACING = 620
const LABEL_ROOM = 90

type Point = [x: number, y: number]

/** Lines of equal value, each with its number, like the isobars of a weather map. */
export function drawIsolines(
  context: CanvasRenderingContext2D,
  grid: WeatherGrid,
  field: Float32Array,
  timeIndex: number,
  { color, edge, dashed }: { color: string; edge: string; dashed?: boolean },
) {
  const { width, height } = context.canvas
  const cols = (grid.cols - 1) * STEPS + 1
  const rows = (grid.rows - 1) * STEPS + 1
  const values = new Float32Array(cols * rows)
  let lowest = Infinity
  let highest = -Infinity
  for (let row = 0; row < rows; row++) {
    const lat = latitudeAt(grid, row / (rows - 1))
    const v = ((grid.north - lat) / (grid.north - grid.south)) * (grid.rows - 1)
    for (let col = 0; col < cols; col++) {
      const value = smoothSample(grid, field, timeIndex, col / STEPS, v)
      values[row * cols + col] = value
      if (value < lowest) lowest = value
      if (value > highest) highest = value
    }
  }
  if (!(highest > lowest)) return

  const interval = INTERVALS.find((step) => (highest - lowest) / step <= MAX_LINES) ?? INTERVALS.at(-1)!
  const toPixels = ([col, row]: Point): Point => [(col / (cols - 1)) * width, (row / (rows - 1)) * height]
  const lines: { level: number; points: Point[] }[] = []
  for (let level = Math.ceil(lowest / interval) * interval; level <= highest; level += interval) {
    for (const points of traceLevel(values, cols, rows, level)) lines.push({ level, points: points.map(toPixels) })
  }

  context.lineJoin = 'round'
  context.lineCap = 'round'
  for (const [style, lineWidth] of [
    [edge, LINE_WIDTH + 3],
    [color, LINE_WIDTH],
  ] as const) {
    context.strokeStyle = style
    context.lineWidth = lineWidth
    context.setLineDash(dashed ? DASHES : [])
    context.beginPath()
    for (const { points } of lines) points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
    context.stroke()
  }
  context.setLineDash([])

  const taken: Point[] = []
  for (const { level, points } of lines) labelLine(context, String(Math.round(level)), points, { color, edge }, taken)
}

/** Cubic B-spline: rounder than the values of the grid, which would draw broken lines. */
function smoothSample(grid: WeatherGrid, field: Float32Array, timeIndex: number, u: number, v: number): number {
  const start = timeIndex * grid.cells
  const [col, row] = [Math.min(grid.cols - 2, Math.floor(u)), Math.min(grid.rows - 2, Math.floor(v))]
  const [across, down] = [spline(u - col), spline(v - row)]
  let sum = 0
  for (let j = 0; j < 4; j++) {
    const y = Math.max(0, Math.min(grid.rows - 1, row + j - 1))
    for (let i = 0; i < 4; i++) {
      const x = Math.max(0, Math.min(grid.cols - 1, col + i - 1))
      sum += field[start + y * grid.cols + x] * across[i] * down[j]
    }
  }
  return sum
}

function spline(t: number): [number, number, number, number] {
  const s = 1 - t
  return [s ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (3 * s ** 3 - 6 * s ** 2 + 4) / 6, t ** 3 / 6]
}

/**
 * Follows one value through the field (marching squares). Each side of a cell crossed by the line is a point, known
 * by its number: the two points of a cell are linked, and the links are then followed from one end to the other.
 */
function traceLevel(values: Float32Array, cols: number, rows: number, level: number): Point[][] {
  const points = new Map<number, Point>()
  const links = new Map<number, number[]>()

  /** Point of the side that starts at a node, towards the right or towards the bottom. */
  const crossing = (col: number, row: number, down: 0 | 1): number => {
    const from = row * cols + col
    const id = from * 2 + down
    if (!points.has(id)) {
      const a = values[from]
      const t = (level - a) / (values[from + (down ? cols : 1)] - a)
      points.set(id, down ? [col, row + t] : [col + t, row])
    }
    return id
  }
  const link = (a: number, b: number) => {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const known = links.get(from)
      if (known) known.push(to)
      else links.set(from, [to])
    }
  }

  for (let row = 0; row < rows - 1; row++) {
    for (let col = 0; col < cols - 1; col++) {
      const i = row * cols + col
      const corners = [values[i], values[i + 1], values[i + cols + 1], values[i + cols]]
      if (corners.some(Number.isNaN)) continue
      const above = corners.map((value) => value >= level)
      const sides = [
        above[0] !== above[1] && crossing(col, row, 0),
        above[1] !== above[2] && crossing(col + 1, row, 1),
        above[2] !== above[3] && crossing(col, row + 1, 0),
        above[3] !== above[0] && crossing(col, row, 1),
      ].filter((side) => side !== false)
      if (sides.length === 2) link(sides[0], sides[1])
      else if (sides.length === 4) {
        // Two lines in the same cell: its middle says which corners belong together.
        const middle = corners.reduce((sum, value) => sum + value, 0) / 4 >= level
        const [top, right, bottom, left] = sides
        if (middle === above[0]) {
          link(top, right)
          link(bottom, left)
        } else {
          link(top, left)
          link(bottom, right)
        }
      }
    }
  }

  const lines: Point[][] = []
  const seen = new Set<number>()
  const follow = (start: number) => {
    const line: Point[] = []
    let current: number | undefined = start
    while (current !== undefined) {
      seen.add(current)
      line.push(points.get(current)!)
      current = links.get(current)!.find((next) => !seen.has(next))
    }
    // A closed line comes back to its first point.
    if (links.get(start)!.length === 2 && line.length > 2) line.push(line[0])
    lines.push(line)
  }
  for (const [id, next] of links) if (next.length === 1 && !seen.has(id)) follow(id)
  for (const id of links.keys()) if (!seen.has(id)) follow(id)
  return lines
}

/** Writes the value along the line, far enough from the other numbers. */
function labelLine(
  context: CanvasRenderingContext2D,
  text: string,
  points: Point[],
  { color, edge }: { color: string; edge: string },
  taken: Point[],
) {
  context.font = FONT
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  let travelled = 0
  let next = LABEL_SPACING / 3
  for (let i = 1; i < points.length - 3; i++) {
    const [x, y] = points[i]
    travelled += Math.hypot(x - points[i - 1][0], y - points[i - 1][1])
    if (travelled < next) continue
    const inside =
      x > LABEL_ROOM && y > LABEL_ROOM && x < context.canvas.width - LABEL_ROOM && y < context.canvas.height - LABEL_ROOM
    if (!inside || taken.some(([a, b]) => Math.hypot(a - x, b - y) < LABEL_ROOM)) continue
    next = travelled + LABEL_SPACING
    taken.push([x, y])
    const [ax, ay] = points[Math.max(0, i - 3)]
    const [bx, by] = points[i + 3]
    const angle = Math.atan2(by - ay, bx - ax)
    context.save()
    context.translate(x, y)
    // Never upside down.
    context.rotate(Math.abs(angle) > Math.PI / 2 ? angle + Math.PI : angle)
    context.lineWidth = 8
    context.strokeStyle = edge
    // Twice: the line must not show through the number.
    context.strokeText(text, 0, 0)
    context.strokeText(text, 0, 0)
    context.fillStyle = color
    context.fillText(text, 0, 0)
    context.restore()
  }
}

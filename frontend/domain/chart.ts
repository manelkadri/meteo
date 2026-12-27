import type { HourlySeries } from '@/shared/forecast'

export interface Scale {
  min: number
  max: number
  ticks: number[]
}

const STEPS = [1, 2, 2.5, 5, 10]

/** Axis with round graduations. `min` forces the start of the axis, `minMax` the smallest end. */
export function niceScale(values: (number | null)[], options: { min?: number; minMax?: number; count?: number } = {}): Scale {
  const finite = values.filter((value): value is number => value !== null && Number.isFinite(value))
  let low = options.min ?? (finite.length ? Math.min(...finite) : 0)
  let high = Math.max(options.minMax ?? -Infinity, finite.length ? Math.max(...finite) : low + 1)
  if (high <= low) {
    high = low + 1
    if (options.min === undefined) low -= 1
  }
  const rawStep = (high - low) / (options.count ?? 4)
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const step = (STEPS.find((candidate) => rawStep / magnitude <= candidate) ?? 10) * magnitude
  const first = Math.floor(low / step)
  const last = Math.ceil(high / step - 1e-9)
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
  return { min: ticks[0], max: ticks[ticks.length - 1], ticks }
}

type Project = (value: number) => number

/** Splits a series into runs of consecutive values: a gap in the data stays a gap in the drawing. */
function runs(values: HourlySeries): [index: number, value: number][][] {
  const result: [number, number][][] = [[]]
  values.forEach((value, index) => {
    if (value === null || !Number.isFinite(value)) result.push([])
    else result[result.length - 1].push([index, value])
  })
  return result.filter((run) => run.length > 0)
}

const path = (points: [number, number][]) => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')

export function linePath(values: HourlySeries, x: Project, y: Project): string {
  return runs(values)
    .map((run) => `M${path(run.map(([index, value]) => [x(index), y(value)]))}`)
    .join('')
}

export function areaPath(values: HourlySeries, x: Project, y: Project, baseline: number): string {
  return runs(values)
    .map((run) => {
      const top = run.map(([index, value]): [number, number] => [x(index), y(value)])
      return `M${path([[top[0][0], baseline], ...top, [top[top.length - 1][0], baseline]])}Z`
    })
    .join('')
}

/** Area between two series, for the hours where both exist. */
export function bandPath(upper: HourlySeries, lower: HourlySeries, x: Project, y: Project): string {
  const both = upper.map((value, index) => (lower[index] === null ? null : value))
  return runs(both)
    .map((run) => {
      const top = run.map(([index, value]): [number, number] => [x(index), y(value)])
      const bottom = run.map(([index]): [number, number] => [x(index), y(lower[index]!)]).reverse()
      return `M${path([...top, ...bottom])}Z`
    })
    .join('')
}

export interface NiceScale {
  min: number
  max: number
  ticks: number[]
}

export function niceScale(
  values: number[],
  options: { min?: number; max?: number; count?: number } = {},
): NiceScale {
  const finite = values.filter((v) => Number.isFinite(v))
  let lo = options.min ?? (finite.length ? Math.min(...finite) : 0)
  let hi = options.max ?? (finite.length ? Math.max(...finite) : 1)
  if (lo === hi) {
    lo -= 1
    hi += 1
  }
  if (options.min == null && options.max == null) {
    const pad = (hi - lo) * 0.12
    lo -= pad
    hi += pad
  }
  const count = options.count ?? 4
  const rawStep = (hi - lo) / count
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)))
  const normalized = rawStep / magnitude
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10) * magnitude
  const niceLo = Math.floor(lo / step) * step
  const niceHi = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = niceLo; v <= niceHi + step * 0.5; v += step) {
    ticks.push(Math.round(v * 1e6) / 1e6)
  }
  return { min: niceLo, max: niceHi, ticks }
}

/** SVG path for a series that may contain gaps (nulls break the line). */
export function linePath(
  values: Array<number | null>,
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  let d = ''
  let penDown = false
  values.forEach((v, i) => {
    if (v == null || !Number.isFinite(v)) {
      penDown = false
      return
    }
    d += `${penDown ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
    penDown = true
  })
  return d
}

/** SVG path for area fills under a series, closing each contiguous run on the baseline. */
export function areaPath(
  values: Array<number | null>,
  x: (index: number) => number,
  y: (value: number) => number,
  baseline: number,
): string {
  let d = ''
  let runStart = -1
  let runEnd = -1
  const flush = () => {
    if (runStart >= 0 && runEnd >= runStart) {
      d += `L${x(runEnd).toFixed(1)},${baseline.toFixed(1)}L${x(runStart).toFixed(1)},${baseline.toFixed(1)}Z`
    }
    runStart = -1
    runEnd = -1
  }
  values.forEach((v, i) => {
    if (v == null || !Number.isFinite(v)) {
      flush()
      return
    }
    if (runStart < 0) {
      runStart = i
      d += `M${x(i).toFixed(1)},${y(v).toFixed(1)}`
    } else {
      d += `L${x(i).toFixed(1)},${y(v).toFixed(1)}`
    }
    runEnd = i
  })
  flush()
  return d
}

/** Band between two series (max on top, min below) as one closed polygon per contiguous run. */
export function bandPath(
  upper: Array<number | null>,
  lower: Array<number | null>,
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  let d = ''
  let runStart = -1
  const flush = (end: number) => {
    if (runStart < 0) return
    for (let i = end; i >= runStart; i--) {
      const v = lower[i]
      if (v != null && Number.isFinite(v)) d += `L${x(i).toFixed(1)},${y(v).toFixed(1)}`
    }
    d += 'Z'
    runStart = -1
  }
  for (let i = 0; i < upper.length; i++) {
    const u = upper[i]
    const l = lower[i]
    const valid = u != null && l != null && Number.isFinite(u) && Number.isFinite(l)
    if (!valid) {
      flush(i - 1)
      continue
    }
    if (runStart < 0) {
      runStart = i
      d += `M${x(i).toFixed(1)},${y(u).toFixed(1)}`
    } else {
      d += `L${x(i).toFixed(1)},${y(u).toFixed(1)}`
    }
  }
  flush(upper.length - 1)
  return d
}

export function closestTimeIndex(times: string[], target: string | null | undefined): number {
  if (times.length === 0) return 0
  if (!target) return 0
  const exact = times.indexOf(target)
  if (exact >= 0) return exact
  const targetMs = Date.parse(`${target}:00`)
  let best = 0
  let bestDiff = Number.POSITIVE_INFINITY
  for (let i = 0; i < times.length; i++) {
    const diff = Math.abs(Date.parse(`${times[i]}:00`) - targetMs)
    if (diff < bestDiff) {
      bestDiff = diff
      best = i
    }
  }
  return best
}

export function dayBreakIndices(times: string[]): number[] {
  const indices: number[] = []
  for (let i = 1; i < times.length; i++) {
    if (times[i].slice(0, 10) !== times[i - 1].slice(0, 10)) indices.push(i)
  }
  return indices
}

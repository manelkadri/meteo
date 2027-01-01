import type { HourlySeries } from './forecast'

/** Three limits between four steps: low, moderate, high, very high. */
export type Thresholds = readonly [number, number, number]

/** Indicative thresholds, in grains/m³. */
export const POLLENS = [
  { key: 'grass_pollen', thresholds: [3, 15, 50] },
  { key: 'birch_pollen', thresholds: [10, 30, 80] },
  { key: 'alder_pollen', thresholds: [10, 30, 80] },
  { key: 'mugwort_pollen', thresholds: [3, 15, 50] },
  { key: 'olive_pollen', thresholds: [10, 30, 80] },
  { key: 'ragweed_pollen', thresholds: [2, 10, 30] },
] as const satisfies { key: string; thresholds: Thresholds }[]

export type PollenVariable = (typeof POLLENS)[number]['key']

/** From 0 (none) to 4: the whole part counts the steps that are passed. */
function levelOf(grains: number, [low, high, highest]: Thresholds): number {
  if (grains <= low) return grains / low
  if (grains <= high) return 1 + (grains - low) / (high - low)
  if (grains <= highest) return 2 + (grains - high) / (highest - high)
  return Math.min(4, 3 + (grains - highest) / highest)
}

/** Level of the most troublesome plant in one hour. A grain of ragweed does not weigh as much as one of birch. */
export function pollenLevel(series: Partial<Record<PollenVariable, HourlySeries>>, index: number): number | null {
  const levels = POLLENS.flatMap(({ key, thresholds }) => {
    const grains = series[key]?.[index]
    return grains == null ? [] : [levelOf(grains, thresholds)]
  })
  return levels.length > 0 ? Math.max(...levels) : null
}

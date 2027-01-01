/** Categorical palette, checked for colour blindness on a white background. Keep the order. */
export const CHART_COLORS = {
  blue: '#257de0',
  orange: '#f47230',
  aqua: '#00b894',
  yellow: '#f2a600',
} as const

/** Aggregates (total, mean) are drawn in ink so that they stand apart from their components. */
export const AGGREGATE_COLOR = '#1d1d1f'

export const CHART_INK = {
  grid: '#e7e7ea',
  axis: '#c2c2c8',
  label: '#6e6e76',
  selection: '#0071e3',
} as const

/** Yellow, orange and red of the official warnings. */
export const VIGILANCE_COLORS = { 2: '#f2c500', 3: '#f08000', 4: '#d3001c' } as const

/** Always shown next to a written level, never alone. */
export const STATUS_COLORS = {
  good: '#0aac23',
  warning: '#fbb315',
  serious: '#f18a59',
  critical: '#dc3c3d',
  severe: '#9c1f2e',
  extreme: '#6a2a7a',
  unknown: '#c2c2c8',
} as const

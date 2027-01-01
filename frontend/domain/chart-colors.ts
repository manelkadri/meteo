import type { Theme } from '@/shared/theme'

/** Categorical palette, checked for colour blindness on a white background. Keep the order. */
export const CHART_COLORS = {
  blue: '#257de0',
  orange: '#f47230',
  aqua: '#00b894',
  yellow: '#f2a600',
} as const

/** Aggregates (total, mean) are drawn in ink so that they stand apart from their components. */
export const AGGREGATE_COLOR = 'var(--color-ink)'

/** From the style sheet: they follow the theme. */
export const CHART_INK = {
  grid: 'var(--color-line-soft)',
  axis: 'var(--color-axis)',
  label: 'var(--color-ink-3)',
  selection: 'var(--color-link)',
  /** Around a dot, to lift it off the lines. */
  ring: 'var(--color-surface)',
} as const

/** Yellow, orange and red of the official warnings. */
export const VIGILANCE_COLORS = { 2: '#f2c500', 3: '#f08000', 4: '#d3001c' } as const

const LIGHT_STATUS = {
  good: '#0aac23',
  warning: '#fbb315',
  serious: '#f18a59',
  critical: '#dc3c3d',
  severe: '#9c1f2e',
  extreme: '#6a2a7a',
  unknown: '#c2c2c8',
}

export type Status = keyof typeof LIGHT_STATUS

/** Always shown next to a written level, never alone. The worst ones are too dark to be seen on a dark ground. */
export const STATUS_COLORS: Record<Theme, Record<Status, string>> = {
  light: LIGHT_STATUS,
  dark: { ...LIGHT_STATUS, critical: '#f0565a', severe: '#d23f77', extreme: '#a86bd0', unknown: '#7d7e87' },
}

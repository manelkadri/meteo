/** Colours of the interface and of the map. Light is the default one. */
export const THEMES = ['light', 'dark'] as const

export type Theme = (typeof THEMES)[number]

/** The choice is kept in a cookie, so that the server writes the page in the right colours at once. */
export const THEME_COOKIE = 'theme'

export function readTheme(value: string | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? 'light'
}

/** Colour of the bars of the browser around the page: the one of the toolbar. */
export const BROWSER_BARS: Record<Theme, string> = { light: '#f5f5f7', dark: '#2b2c30' }

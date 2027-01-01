'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { keepChoice } from '@/frontend/ui/keep-choice'
import { BROWSER_BARS, THEME_COOKIE, type Theme } from '@/shared/theme'

interface ThemeChoice {
  theme: Theme
  /** Changes the colours in place: the map, the place and the hour stay as they are. */
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeChoice | null>(null)

export function ThemeProvider({ initial, children }: { initial: Theme; children: ReactNode }) {
  const [theme, setTheme] = useState(initial)
  const value = useMemo(
    () => ({
      theme,
      toggleTheme() {
        const next = theme === 'dark' ? 'light' : 'dark'
        setTheme(next)
        document.documentElement.dataset.theme = next
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_BARS[next])
        keepChoice(THEME_COOKIE, next)
      },
    }),
    [theme],
  )
  return <ThemeContext value={value}>{children}</ThemeContext>
}

/** Only for what is drawn by hand, such as the map: the interface follows the theme through its style sheet. */
export function useTheme(): ThemeChoice {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme doit être appelé dans ThemeProvider')
  return value
}

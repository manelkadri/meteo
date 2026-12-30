'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { LANGUAGE_COOKIE, type LanguageId } from '@/shared/language'
import { LANGUAGES, type Language } from './languages'

const YEAR_SECONDS = 365 * 24 * 60 * 60

interface LanguageChoice extends Language {
  /** Changes the words in place: the map, the place and the hour stay as they are. */
  setLanguage: (id: LanguageId) => void
}

const LanguageContext = createContext<LanguageChoice | null>(null)

export function LanguageProvider({ initial, children }: { initial: LanguageId; children: ReactNode }) {
  const [id, setId] = useState(initial)
  const value = useMemo(
    () => ({
      ...LANGUAGES[id],
      setLanguage(next: LanguageId) {
        setId(next)
        document.documentElement.lang = next
        document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`
      },
    }),
    [id],
  )
  return <LanguageContext value={value}>{children}</LanguageContext>
}

/** Words of the interface, and the way to write numbers and dates, in the chosen language. */
export function useLanguage(): LanguageChoice {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useLanguage doit être appelé dans LanguageProvider')
  return value
}

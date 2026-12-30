/** Languages of the interface. French is the default one. */
export const LANGUAGE_IDS = ['fr', 'en'] as const

export type LanguageId = (typeof LANGUAGE_IDS)[number]

export const DEFAULT_LANGUAGE: LanguageId = 'fr'

/** The choice is kept in a cookie, so that the server writes the page in the right language at once. */
export const LANGUAGE_COOKIE = 'langue'

export function readLanguage(value: string | undefined): LanguageId {
  return LANGUAGE_IDS.find((id) => id === value) ?? DEFAULT_LANGUAGE
}

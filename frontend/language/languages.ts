import { createFormats } from '@/frontend/domain/format'
import { ApiError } from '@/shared/errors'
import type { LanguageId } from '@/shared/language'
import { en } from './en'
import { fr, type Texts } from './fr'

function createLanguage(id: LanguageId, locale: string, name: string, text: Texts) {
  return {
    id,
    /** Written in the language itself: whoever looks for it can read it. */
    name,
    text,
    ...createFormats(locale, text.values),
    /** What went wrong, in words. */
    describeError: (error: unknown) => text.errors[error instanceof ApiError ? error.kind : 'unknown'],
  }
}

/** The words of a language, and its way of writing numbers and dates. */
export type Language = ReturnType<typeof createLanguage>

export const LANGUAGES: Record<LanguageId, Language> = {
  fr: createLanguage('fr', 'fr-FR', 'Français', fr),
  // British English: hours up to 24 and the day before the month, as in French.
  en: createLanguage('en', 'en-GB', 'English', en),
}

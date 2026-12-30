import 'server-only'
import { ApiError } from '@/shared/errors'
import { DEFAULT_LANGUAGE, LANGUAGE_IDS, type LanguageId } from '@/shared/language'

function invalid(name: string): ApiError {
  return new ApiError('invalid', `Paramètre « ${name} » absent ou invalide.`)
}

/** Typed and validated access to the query string of a request. */
export class Query {
  constructor(private readonly params: URLSearchParams) {}

  number(name: string, min: number, max: number): number {
    const raw = this.params.get(name)
    const value = raw === null || raw.trim() === '' ? Number.NaN : Number(raw)
    if (!Number.isFinite(value) || value < min || value > max) throw invalid(name)
    return value
  }

  integer(name: string, min: number, max: number): number {
    const value = this.number(name, min, max)
    if (!Number.isInteger(value)) throw invalid(name)
    return value
  }

  text(name: string, minLength: number, maxLength: number): string {
    const value = this.params.get(name)?.trim() ?? ''
    if (value.length < minLength || value.length > maxLength) throw invalid(name)
    return value
  }

  /** One of the known values, or `fallback` when the parameter is left out. */
  choice<T extends string>(name: string, known: readonly T[], fallback: T): T {
    const raw = this.params.get(name)
    if (raw === null) return fallback
    const value = known.find((item) => item === raw)
    if (value === undefined) throw invalid(name)
    return value
  }

  timeZone(name: string): string {
    const value = this.text(name, 1, 64)
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value })
    } catch {
      throw invalid(name)
    }
    return value
  }

  /** Language of the names of places. */
  language(): LanguageId {
    return this.choice('language', LANGUAGE_IDS, DEFAULT_LANGUAGE)
  }

  coordinates(): { lat: number; lng: number } {
    return { lat: this.number('lat', -90, 90), lng: this.number('lng', -180, 180) }
  }
}

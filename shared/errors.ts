/** Categories of failure shared by the API and the interface. */
export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'http'
  | 'quota'
  /** The source answers, but has no data for this place. */
  | 'unavailable'
  | 'parse'
  | 'invalid'

/** Body of every non-2xx answer of our own API. */
export interface ApiErrorBody {
  error: { kind: ApiErrorKind; message: string }
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind

  constructor(kind: ApiErrorKind, message: string) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Erreur inconnue'
}

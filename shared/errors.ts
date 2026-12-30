/** Categories of failure shared by the API and the interface, which words them in the language of the reader. */
export type ApiErrorKind =
  /** Our own server does not answer. */
  | 'offline'
  | 'network'
  | 'timeout'
  | 'http'
  /** The source says which of its limits is reached: the wait is not the same. */
  | 'quota-minute'
  | 'quota-hour'
  | 'quota-day'
  | 'quota'
  /** The source answers, but has no data for this place. */
  | 'unavailable'
  | 'parse'
  | 'invalid'

/** Body of every non-2xx answer of our own API. The message is for whoever has to find the cause. */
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

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'unavailable' | 'parse'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  readonly api: string

  constructor(message: string, options: { kind: ApiErrorKind; status?: number; api: string }) {
    super(message)
    this.name = 'ApiError'
    this.kind = options.kind
    this.status = options.status
    this.api = options.api
  }
}

interface FetchJsonOptions {
  signal?: AbortSignal
  timeoutMs?: number
  retries?: number
  api?: string
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')
}

async function fetchOnce(url: string, timeoutMs: number, outerSignal: AbortSignal | undefined, api: string) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
  const onOuterAbort = () => controller.abort()
  outerSignal?.addEventListener('abort', onOuterAbort, { once: true })

  try {
    const response = await fetch(url, { signal: controller.signal })
    const text = await response.text()
    let body: unknown = null
    if (text.length > 0) {
      try {
        body = JSON.parse(text)
      } catch {
        body = null
      }
    }
    if (!response.ok) {
      const reason =
        body && typeof body === 'object' && 'reason' in body && typeof body.reason === 'string'
          ? body.reason
          : `HTTP ${response.status}`
      const bodyError = body && typeof body === 'object' && 'error' in body && body.error === true
      // Open-Meteo answers 400 with a JSON reason when a model does not cover a location,
      // and 429 (or a minutely reason) when the request quota is exceeded.
      const kind: ApiErrorKind = bodyError || response.status === 400 ? 'unavailable' : 'http'
      const message = /limit exceeded/i.test(reason)
        ? 'Limite de requêtes Open-Meteo atteinte. Réessayez dans une minute.'
        : reason
      throw new ApiError(message, { kind, status: response.status, api })
    }
    if (body === null) throw new ApiError('Réponse illisible', { kind: 'parse', api })
    return body
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (timedOut) throw new ApiError('Délai d’attente dépassé', { kind: 'timeout', api })
    if (isAbortError(error) || outerSignal?.aborted) throw error
    throw new ApiError('Réseau indisponible', { kind: 'network', api })
  } finally {
    clearTimeout(timer)
    outerSignal?.removeEventListener('abort', onOuterAbort)
  }
}

/**
 * Single entry point for Open-Meteo calls: timeout, one controlled retry on transient failures,
 * JSON parsing and explicit error categories (network, timeout, HTTP, coverage).
 */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { signal, timeoutMs = 20_000, retries = 1, api = 'Open-Meteo' } = options
  let lastError: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return (await fetchOnce(url, timeoutMs, signal, api)) as T
    } catch (error) {
      lastError = error
      if (signal?.aborted) throw error
      const retryable =
        error instanceof ApiError ? error.kind === 'network' || error.kind === 'timeout' || error.kind === 'http' : false
      if (!retryable || attempt === retries) throw error
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)))
    }
  }
  throw lastError
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Erreur inconnue'
}

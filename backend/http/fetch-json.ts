import 'server-only'
import { ApiError, type ApiErrorKind } from '@/shared/errors'

interface FetchOptions {
  timeoutMs?: number
  retries?: number
  headers?: Record<string, string>
}

function reasonOf(body: unknown): string | null {
  if (body && typeof body === 'object' && 'reason' in body && typeof body.reason === 'string') return body.reason
  return null
}

function quotaKind(reason: string | null): ApiErrorKind {
  if (reason && /minutely/i.test(reason)) return 'quota-minute'
  if (reason && /hourly/i.test(reason)) return 'quota-hour'
  if (reason && /daily/i.test(reason)) return 'quota-day'
  return 'quota'
}

function parse(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

async function fetchOnce(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<string> {
  let response: Response
  let text: string
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
    text = await response.text()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      throw new ApiError('timeout', 'La source met trop de temps à répondre.')
    }
    throw new ApiError('network', 'La source de données est injoignable.')
  }

  if (!response.ok) {
    const reason = reasonOf(parse(text))
    if (response.status === 429 || (reason && /limit exceeded/i.test(reason))) {
      throw new ApiError(quotaKind(reason), reason ?? 'Limite de requêtes atteinte.')
    }
    // Open-Meteo answers 400 with a reason when a model does not cover the location.
    if (response.status === 400) throw new ApiError('unavailable', 'Aucune donnée disponible pour ce lieu.')
    throw new ApiError('http', `La source a répondu par une erreur (${response.status}).`)
  }
  return text
}

const RETRYABLE = new Set(['network', 'timeout', 'http'])

/** Single exit point towards third-party APIs: timeout, one retry on transient failures, typed errors. */
export async function fetchText(url: string, options: FetchOptions = {}): Promise<string> {
  const { timeoutMs = 20_000, retries = 1, headers } = options
  for (let attempt = 0; ; attempt++) {
    try {
      return await fetchOnce(url, timeoutMs, headers)
    } catch (error) {
      const retryable = error instanceof ApiError && RETRYABLE.has(error.kind)
      if (!retryable || attempt >= retries) throw error
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)))
    }
  }
}

export async function fetchJson<T>(url: string, options?: FetchOptions): Promise<T> {
  const body = parse(await fetchText(url, options))
  if (body === null) throw new ApiError('parse', 'Réponse illisible de la source.')
  return body as T
}

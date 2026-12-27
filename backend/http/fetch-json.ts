import 'server-only'
import { ApiError } from '@/shared/errors'

interface FetchJsonOptions {
  timeoutMs?: number
  retries?: number
  headers?: Record<string, string>
}

function reasonOf(body: unknown): string | null {
  if (body && typeof body === 'object' && 'reason' in body && typeof body.reason === 'string') return body.reason
  return null
}

/** The source says which of its limits is reached: the wait is not the same. */
function quotaMessage(reason: string | null): string {
  if (reason && /minutely/i.test(reason)) return 'Limite de requêtes par minute atteinte. Réessayez dans une minute.'
  if (reason && /hourly/i.test(reason)) return 'Limite de requêtes par heure atteinte. Réessayez dans une heure au plus.'
  if (reason && /daily/i.test(reason)) return 'Limite de requêtes par jour atteinte. Réessayez demain.'
  return 'Limite de requêtes atteinte. Réessayez plus tard.'
}

async function fetchOnce(url: string, timeoutMs: number, headers?: Record<string, string>): Promise<unknown> {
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

  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = null
  }

  if (!response.ok) {
    const reason = reasonOf(body)
    if (response.status === 429 || (reason && /limit exceeded/i.test(reason))) {
      throw new ApiError('quota', quotaMessage(reason))
    }
    // Open-Meteo answers 400 with a reason when a model does not cover the location.
    if (response.status === 400) throw new ApiError('unavailable', 'Aucune donnée disponible pour ce lieu.')
    throw new ApiError('http', `La source a répondu par une erreur (${response.status}).`)
  }
  if (body === null) throw new ApiError('parse', 'Réponse illisible de la source.')
  return body
}

const RETRYABLE = new Set(['network', 'timeout', 'http'])

/** Single exit point towards third-party APIs: timeout, one retry on transient failures, typed errors. */
export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 20_000, retries = 1, headers } = options
  for (let attempt = 0; ; attempt++) {
    try {
      return (await fetchOnce(url, timeoutMs, headers)) as T
    } catch (error) {
      const retryable = error instanceof ApiError && RETRYABLE.has(error.kind)
      if (!retryable || attempt >= retries) throw error
      await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)))
    }
  }
}

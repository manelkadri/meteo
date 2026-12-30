import 'server-only'
import { ApiError, type ApiErrorBody, type ApiErrorKind } from '@/shared/errors'
import { Query } from './query'

/** Shorter than the server cache, so that a CDN does not add much to the age of a forecast. */
export const FORECAST_SHARED_SECONDS = 15 * 60

const STATUS: Record<ApiErrorKind, number> = {
  invalid: 400,
  unavailable: 404,
  'quota-minute': 429,
  'quota-hour': 429,
  'quota-day': 429,
  quota: 429,
  offline: 502,
  http: 502,
  network: 502,
  parse: 502,
  timeout: 504,
}

function errorResponse(error: unknown): Response {
  const known = error instanceof ApiError
  if (!known) console.error('Erreur inattendue dans une route API', error)
  const body: ApiErrorBody = {
    error: known ? { kind: error.kind, message: error.message } : { kind: 'http', message: 'Erreur interne du serveur.' },
  }
  return Response.json(body, {
    status: known ? STATUS[error.kind] : 500,
    headers: { 'Cache-Control': 'no-store' },
  })
}

/**
 * Turns a service into a GET handler: parses the query, serialises the result, maps errors to
 * HTTP codes and lets a CDN keep the answer for `sharedMaxAge` seconds.
 */
export function jsonRoute<T>(sharedMaxAge: number, handler: (query: Query) => Promise<T>) {
  return async function GET(request: Request): Promise<Response> {
    try {
      const data = await handler(new Query(new URL(request.url).searchParams))
      return Response.json(data, {
        headers: { 'Cache-Control': `public, max-age=60, s-maxage=${sharedMaxAge}` },
      })
    } catch (error) {
      return errorResponse(error)
    }
  }
}

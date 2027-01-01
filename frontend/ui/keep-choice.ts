const YEAR_SECONDS = 365 * 24 * 60 * 60

/** Keeps a choice in a cookie: the server reads it to write the next page the same way. */
export function keepChoice(cookie: string, value: string) {
  document.cookie = `${cookie}=${value}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`
}

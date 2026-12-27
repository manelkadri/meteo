import 'server-only'

interface Entry<T> {
  value: Promise<T>
  expiresAt: number
}

/**
 * Small LRU cache with a lifetime. It stores promises, so simultaneous requests for the same
 * key share a single upstream call. Failures are never kept.
 */
export class MemoryCache<T> {
  private readonly entries = new Map<string, Entry<T>>()

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  getOrLoad(key: string, load: () => Promise<T>): Promise<T> {
    const existing = this.entries.get(key)
    if (existing && existing.expiresAt > Date.now()) {
      this.entries.delete(key)
      this.entries.set(key, existing)
      return existing.value
    }

    const entry: Entry<T> = { value: load(), expiresAt: Date.now() + this.ttlMs }
    this.entries.delete(key)
    this.entries.set(key, entry)
    entry.value.catch(() => {
      if (this.entries.get(key) === entry) this.entries.delete(key)
    })

    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value
      if (oldest === undefined) break
      this.entries.delete(oldest)
    }
    return entry.value
  }
}

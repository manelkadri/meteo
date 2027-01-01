import 'server-only'

interface Entry<T> {
  value: Promise<T>
  expiresAt: number
  /** Until then, an expired value can still replace a failed call. */
  usableUntil: number
}

/** After a failure, the old value is served for this long before the source is asked again. */
const RETRY_AFTER_MS = 60_000

/**
 * Small LRU cache with a lifetime. It stores promises, so simultaneous requests for the same
 * key share a single upstream call. Failures are never kept: when the source fails, a value
 * that expired less than `staleMs` ago is served instead.
 */
export class MemoryCache<T> {
  private readonly entries = new Map<string, Entry<T>>()

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly staleMs = 0,
  ) {}

  async getOrLoad(key: string, load: () => Promise<T>): Promise<T> {
    const [value] = await this.getMany([key], async () => [await load()])
    return value
  }

  /** Values of several keys. `load` receives those that are missing, and answers in the same order. */
  getMany(keys: string[], load: (missing: string[]) => Promise<T[]>): Promise<T[]> {
    const now = Date.now()
    const missing = keys.filter((key) => (this.entries.get(key)?.expiresAt ?? 0) <= now)
    if (missing.length > 0) {
      const batch = load(missing)
      missing.forEach((key, index) => this.store(key, batch.then((values) => values[index])))
    }
    const values = keys.map((key) => this.touch(key))
    this.evict()
    return Promise.all(values)
  }

  /** True when nothing would have to be loaded, or is being loaded. */
  hasAll(keys: string[]): boolean {
    const now = Date.now()
    return keys.every((key) => (this.entries.get(key)?.expiresAt ?? 0) > now)
  }

  private store(key: string, fresh: Promise<T>) {
    const previous = this.entries.get(key)
    const expiresAt = Date.now() + this.ttlMs
    const entry: Entry<T> = { value: fresh, expiresAt, usableUntil: expiresAt + this.staleMs }
    entry.value = fresh.catch((error) => {
      const fallback = previous && previous.usableUntil > Date.now() ? previous : null
      if (this.entries.get(key) === entry) {
        if (fallback) this.entries.set(key, { ...fallback, expiresAt: Date.now() + RETRY_AFTER_MS })
        else this.entries.delete(key)
      }
      if (!fallback) throw error
      return fallback.value
    })
    this.entries.set(key, entry)
  }

  /** Moves the entry to the end of the map, where the most recent ones are. */
  private touch(key: string): Promise<T> {
    const entry = this.entries.get(key)!
    this.entries.delete(key)
    this.entries.set(key, entry)
    return entry.value
  }

  private evict() {
    for (const key of this.entries.keys()) {
      if (this.entries.size <= this.maxEntries) return
      this.entries.delete(key)
    }
  }
}

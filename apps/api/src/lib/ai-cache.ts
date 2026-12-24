/**
 * Bounded L1 in-memory TTL cache + singleflight in-flight deduplication for
 * public, non-personal educational AI responses.
 *
 * Strictly NEVER used for private tutor conversations, writing feedback,
 * or user-specific analytics/plans.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MAX_ENTRIES = 500;
const store = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

export function normalizeCacheKey(parts: Array<string | number | undefined>): string {
  return parts
    .filter((p) => p !== undefined && p !== "")
    .map((p) => String(p).trim().toLowerCase().replace(/\s+/g, " "))
    .join(":");
}

export function getCached<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  // Refresh insertion order for lightweight LRU eviction
  store.delete(key);
  store.set(key, entry);
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  if (ttlMs <= 0) return;
  if (store.size >= MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) store.delete(oldestKey);
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/**
 * Deduplicates simultaneous identical cacheable requests so N concurrent callers
 * share a single Gemini invocation instead of triggering redundant quota burn.
 */
export async function withSingleflight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = fn().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}

export function getAiCacheStats(): { entries: number; inFlight: number } {
  return { entries: store.size, inFlight: inFlight.size };
}

import "server-only";

import { getPublicEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { VocabularyCategoryRow, VocabularyWordWithCategory } from "@/types/database";

/**
 * High-performance L1 in-memory + optional L2 Upstash Redis REST cache
 * STRICTLY for public, non-personal WordWise catalog data:
 *  - Published vocabulary catalog (~546 rows, ~190 KB)
 *  - Visible categories + published word counts
 *  - Daily Word of the Day ID
 *
 * SECURITY CONTRACT:
 *  - NEVER caches user_progress, bookmarks, quiz_attempts, profiles, tokens,
 *    or any user-specific/private record.
 *  - Uses `supabase.auth` anon/public RLS OR explicit `status = 'published'`
 *    queries from the caller's Supabase client so permissions are always honored.
 *  - Graceful fallback: if Upstash Redis is unconfigured or times out (400ms),
 *    requests seamlessly use L1 + PostgreSQL.
 */

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const REDIS_TIMEOUT_MS = 400;
const KEY_PREFIX = "ww:v1:web:";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const l1Store = new Map<string, CacheEntry<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function getRedisConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL ?? "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
  if (!url.startsWith("https://") || token.length < 10) return null;
  return { url, token };
}

async function redisGet<T>(key: string): Promise<T | null> {
  const cfg = getRedisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(KEY_PREFIX + key)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: string | null };
    if (typeof json.result !== "string") return null;
    return JSON.parse(json.result) as T;
  } catch {
    return null;
  }
}

async function redisSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const cfg = getRedisConfig();
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/set/${encodeURIComponent(KEY_PREFIX + key)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ex: Math.max(10, Math.round(ttlSeconds)), value: JSON.stringify(value) }),
      cache: "no-store",
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    }).catch(() => {});
  } catch {
    // Redis must never break application requests.
  }
}

async function redisDel(...keys: string[]): Promise<void> {
  const cfg = getRedisConfig();
  if (!cfg || keys.length === 0) return;
  try {
    const encoded = keys.map((k) => encodeURIComponent(KEY_PREFIX + k)).join("/");
    await fetch(`${cfg.url}/del/${encoded}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    }).catch(() => {});
  } catch {
    // Ignore Redis delete failures.
  }
}

async function cachedWithSingleflight<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const hit = l1Store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const existing = inFlight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = (async () => {
    // Try optional shared L2 Upstash Redis before hitting PostgreSQL
    const l2 = await redisGet<T>(key);
    if (l2 !== null) {
      l1Store.set(key, { value: l2, expiresAt: Date.now() + ttlMs });
      return l2;
    }

    const fresh = await loader();
    l1Store.set(key, { value: fresh, expiresAt: Date.now() + ttlMs });
    void redisSet(key, fresh, Math.round(ttlMs / 1000));
    return fresh;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, promise);
  return promise;
}

export const CATALOG_KEYS = {
  publishedWords: "catalog:published-words",
  visibleCategories: "catalog:visible-categories",
  wotdPrefix: "catalog:wotd:"
} as const;

export function invalidatePublicCatalogCache(dayDate?: string): void {
  l1Store.delete(CATALOG_KEYS.publishedWords);
  l1Store.delete(CATALOG_KEYS.visibleCategories);
  const toDelete: string[] = [CATALOG_KEYS.publishedWords, CATALOG_KEYS.visibleCategories];
  if (dayDate) {
    const wotdKey = `${CATALOG_KEYS.wotdPrefix}${dayDate}`;
    l1Store.delete(wotdKey);
    toDelete.push(wotdKey);
  }
  void redisDel(...toDelete);
}

/**
 * Loads all published vocabulary words (with embedded category) from L1 -> optional Redis -> DB.
 * Uses only public non-personal published rows and cuts repeated Vocabulary / WOTD / Learn loads
 * from ~2,627 ms (563 KB) down to < 1 ms warm.
 */
export async function getCachedPublishedWords(): Promise<VocabularyWordWithCategory[]> {
  if (!getPublicEnv().isSupabaseConfigured) return [];
  return cachedWithSingleflight(CATALOG_KEYS.publishedWords, DEFAULT_TTL_MS, async () => {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("vocabulary_words")
      .select(
        "id, legacy_id, word, slug, pronunciation, part_of_speech, definition, detailed_definition, explanation, example_sentence, extra_examples, synonyms, antonyms, difficulty, status, image_url, category_id, created_at, updated_at, category:vocabulary_categories(id, name, slug, icon, color)"
      )
      .eq("status", "published")
      .order("word", { ascending: true });

    if (error || !data) {
      return [];
    }
    return data as unknown as VocabularyWordWithCategory[];
  });
}

/**
 * Loads visible categories with exact published word counts (computed once per 5 min).
 */
export async function getCachedVisibleCategories(): Promise<
  Array<VocabularyCategoryRow & { wordCount: number }>
> {
  if (!getPublicEnv().isSupabaseConfigured) return [];
  return cachedWithSingleflight(CATALOG_KEYS.visibleCategories, DEFAULT_TTL_MS, async () => {
    const supabase = await createSupabaseServerClient();
    const [{ data: categories }, words] = await Promise.all([
      supabase.from("vocabulary_categories").select("*").eq("is_visible", true).order("name"),
      getCachedPublishedWords()
    ]);

    const counts = new Map<string, number>();
    for (const w of words) {
      counts.set(w.category_id, (counts.get(w.category_id) ?? 0) + 1);
    }

    return ((categories ?? []) as VocabularyCategoryRow[]).map((cat) => ({
      ...cat,
      wordCount: counts.get(cat.id) ?? 0
    }));
  });
}

/**
 * Resolves the consistent published Word of the Day for `dayDate` (UTC YYYY-MM-DD)
 * without downloading all 546 full rows on every dashboard hit.
 */
export async function getCachedWordOfTheDay(
  dayDate: string,
  selectDeterministicIndex: (date: string, length: number) => number
): Promise<VocabularyWordWithCategory | null> {
  if (!getPublicEnv().isSupabaseConfigured) return null;
  return cachedWithSingleflight(`${CATALOG_KEYS.wotdPrefix}${dayDate}`, 30 * 60 * 1000, async () => {
    const supabase = await createSupabaseServerClient();
    const { data: pinned } = await supabase
      .from("word_of_the_day")
      .select("word_id")
      .eq("day_date", dayDate)
      .maybeSingle();

    const words = await getCachedPublishedWords();
    if (words.length === 0) return null;

    if (pinned?.word_id) {
      const match = words.find((w) => w.id === pinned.word_id);
      if (match) return match;
    }

    const idx = selectDeterministicIndex(dayDate, words.length);
    return words[idx] ?? words[0] ?? null;
  });
}

/**
 * Optional L2 distributed Redis cache (Upstash Redis REST API) for WordWise API.
 *
 * WHY UPSTASH REST?
 * - Zero new TCP pool dependencies; works identically on Render, serverless Vercel,
 *   and local development without connection exhaustion.
 * - Strict 400ms timeout + graceful failure fallback: Redis is NEVER a single point
 *   of failure. When unconfigured or unreachable, WordWise transparently falls back
 *   to L1 in-memory cache + PostgreSQL.
 *
 * SECURITY CONTRACT:
 * - Strictly for PUBLIC, non-personal data (published catalog, categories, WOTD,
 *   and public non-personal AI explainer/comparison/sentence responses).
 * - NEVER stores passwords, JWTs, API keys, private conversations, or user-specific rows.
 */

export interface RedisStats {
  configured: boolean;
  hits: number;
  misses: number;
  errors: number;
  hitRatePct: number;
}

const KEY_PREFIX = "ww:v1:api:";
const REDIS_TIMEOUT_MS = 400;

let hits = 0;
let misses = 0;
let errors = 0;

function getConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL ?? "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN ?? "").trim();
  if (!url.startsWith("https://") || token.length < 10) return null;
  return { url, token };
}

export function isRedisConfigured(): boolean {
  return getConfig() !== null;
}

export function getRedisStats(): RedisStats {
  const total = hits + misses;
  return {
    configured: isRedisConfigured(),
    hits,
    misses,
    errors,
    hitRatePct: total > 0 ? Math.round((hits / total) * 1000) / 10 : 0
  };
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const cfg = getConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/get/${encodeURIComponent(KEY_PREFIX + key)}`, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    });
    if (!res.ok) {
      errors += 1;
      return null;
    }
    const body = (await res.json()) as { result?: string | null };
    if (typeof body.result !== "string") {
      misses += 1;
      return null;
    }
    hits += 1;
    return JSON.parse(body.result) as T;
  } catch {
    errors += 1;
    return null;
  }
}

export async function redisSetJson<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  const cfg = getConfig();
  if (!cfg) return;
  try {
    const res = await fetch(`${cfg.url}/set/${encodeURIComponent(KEY_PREFIX + key)}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ ex: Math.max(10, Math.round(ttlSeconds)), value: JSON.stringify(value) }),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    });
    if (!res.ok) errors += 1;
  } catch {
    errors += 1;
  }
}

export async function redisDelKeys(...keys: string[]): Promise<void> {
  const cfg = getConfig();
  if (!cfg || keys.length === 0) return;
  try {
    const encoded = keys.map((k) => encodeURIComponent(KEY_PREFIX + k)).join("/");
    const res = await fetch(`${cfg.url}/del/${encoded}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
    });
    if (!res.ok) errors += 1;
  } catch {
    errors += 1;
  }
}

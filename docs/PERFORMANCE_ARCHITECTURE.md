# WordWise — Performance Architecture

This document explains WordWise's multi-layer performance, caching, authentication, and observability architecture.

---

## 1. System Data & Caching Flow

```mermaid
flowchart TB
    Browser["Browser (Persistent Shell + loading.tsx + Snappy Motion)"]
    Proxy["src/proxy.ts — Cookie Check + ES256 getClaims() (< 1 ms)"]
    Next["Vercel — Next.js 16 App Router (React cache() Auth + Parallel RSC)"]
    WebL1["Web L1 In-Memory Cache (546 words, 14 categories, WOTD)"]
    Redis["Optional Upstash Redis REST L2 (Public Non-Personal Data Only, 400ms timeout)"]
    API["Render — Express 5 API (Gzip + Server-Timing + Keep-Alive 65s)"]
    ApiAuth["requireAuth() — SHA-256 30s Cache + ES256 getClaims()"]
    AiL1["AI L1 LRU (500) + Singleflight + 0.47ms In-Memory RAG"]
    Gemini["Google Gemini (@google/genai, SSE Streaming)"]
    PG["Supabase PostgreSQL 17.12 (0 unindexed FKs, 0 dupe indexes, 39 initPlan RLS)"]

    Browser --> Proxy --> Next
    Next --> WebL1
    WebL1 -.->|"Miss (optional)"| Redis
    Redis -.->|"Miss"| PG
    Next -->|"User-scoped RLS queries"| PG
    Next -->|"Bearer JWT + X-Request-Id"| API
    API --> ApiAuth --> PG
    API --> AiL1 --> Gemini
    API -->|"Admin mutations invalidate"| Redis
```

---

## 2. Caching Layers & Security Boundaries

| Layer | File | What It Stores | TTL | Security Rule |
| --- | --- | --- | --- | --- |
| **React Request Cache** | `src/lib/auth/session.ts` | Single-request `AuthContext` | 1 HTTP request | Never shared across users or requests |
| **API Auth Cache** | `apps/api/src/middleware/auth.ts` | Verified `AuthContext` (no raw JWT) | `30 s` (capped to `exp`) | Keyed by SHA-256 of JWT; evicted on suspend |
| **Web L1 Catalog Cache** | `src/lib/cache/catalog-cache.ts` | Published words (546), categories, WOTD | `5 min` (`30 min` WOTD) | Strictly public, non-personal rows only |
| **Optional Redis L2** | `src/lib/cache/catalog-cache.ts`, `apps/api/src/lib/redis-cache.ts` | Shared public catalog across instances | `5 min` (`30 min` WOTD) | `400 ms` timeout; zero PII/tokens/private chats |
| **AI L1 + Singleflight** | `apps/api/src/lib/ai-cache.ts` | Public explainer/comparison/sentence/discovery JSON | Task TTL | Private tutor/writing/insights NEVER cached globally |
| **In-Memory RAG** | `apps/api/src/lib/vocab-rag.ts` | 546 tokenized catalog entries (~190 KB) | `10 min` SWR | Public catalog only (`~0.47 ms` warm lookup) |
| **PostgreSQL** | `supabase/migrations/009_*.sql` | Authoritative state, RLS, `idx_vocabulary_words_status_word` | Persistent | `30/30` tables RLS enabled, `66` public policies |

---

## 3. Why No Redux / Zustand / TanStack Query?

- WordWise uses **Next.js 16 App Router Server Components + Server Actions + URL Search Params**.
- Server-rendered pages eliminate client-side fetch waterfalls and keep the client bundle lean.
- Optimistic mutations (like Learn/Bookmark toggles in `src/features/student/word-actions.tsx`) use local React state with rollback — instant feedback with zero extra dependency weight.
- Adding Redux, Zustand, or TanStack Query would introduce competing state layers and larger JS bundles without fixing the real bottlenecks (auth RTTs, full-table scans, missing indexes, and missing `loading.tsx`).

---

## 4. Redis Evaluation

- **Single-instance / current scale (546 words):** L1 in-memory cache already serves catalog & RAG lookups in `< 0.5 ms` at **\$0/month**.
- **Multi-instance / serverless production (Vercel + Render replicas):** An optional, dependency-free **Upstash Redis REST** L2 cache is wired in and activates automatically once `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are supplied. Redis is **never** a single point of failure.

---

## 5. Observability

- **Backend:** Every Express response includes `X-Request-Id` and `Server-Timing: total;dur=<ms>`. Requests exceeding `400 ms` (excluding SSE streams) log secret-free `[WordWise HTTP Slow]` records.
- **Health Endpoint:** `GET /api/v1/health` exposes `aiCacheEntries`, `redisConfigured`, and `redisHitRatePct` (zero credentials or URLs).
- **Recommended Zero-Code Production Addition:** Enable **Vercel Analytics & Speed Insights** in the Vercel dashboard for real-user LCP/INP/CLS tracking.

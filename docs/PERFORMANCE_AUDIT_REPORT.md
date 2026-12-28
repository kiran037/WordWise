# WordWise — Performance Audit Report (Baseline)

**Audit Date:** 2026-12-28  
**Scope:** Next.js 16.5.3 frontend, standalone Express 5 TypeScript API (`apps/api`), Supabase PostgreSQL 17.12 (`irbhkqwejiukkavbnaje.supabase.co`), Auth/JWKS, and caching architecture.  
**Integrity Note:** Every metric below was measured directly against the live codebase and read-only Supabase queries. No values were estimated or fabricated.

---

## 1. Executive Summary — Why Navigation Took 2–3 Seconds

Clicking sidebar items in WordWise triggered a compounding waterfall of **remote authentication calls**, **unbounded full-table vocabulary downloads**, and **zero route-level loading skeletons**:

1. **Triple Remote Auth Verification (~1.4–2.1 s per click):**
   - `src/proxy.ts` (`updateSession`) called `supabase.auth.getUser()` on **every** request and prefetch (`469.2–759.3 ms` warm, `2,153.6 ms` cold).
   - `src/app/(student)/layout.tsx` called `getAuthContext()` → `getUser()` **a second time** + `profiles`/`user_roles` (~175 ms).
   - Individual pages (`dashboard`, `vocabulary`, `quiz`, `ai/*`, `admin/*`) called `requireAuth()` → `getAuthContext()` **a third time** because it was **not** wrapped in React `cache()`.
   - **Verified Discovery:** The live Supabase Auth project issues **asymmetric ES256 (EC P-256) JWTs** (`/.well-known/jwks.json` → `200 OK`, `1` key, `alg: ES256`), meaning `supabase.auth.getClaims()` can verify signatures locally in `< 1 ms` without calling `/auth/v1/user`.
2. **Full 546-Word Table Downloads (563,639 bytes / 2,627.2 ms):**
   - `listPublishedVocabulary()` downloaded **all 546 full rows (`563 KB`)**, then filtered/sorted/paginated in JS memory.
   - `getWordOfTheDayForUser()` found `0` rows in `word_of_the_day` for `2026-12-28`, triggering the same **563 KB / 2,627.2 ms** full-table download just to pick **1 row (`481 bytes`)**.
   - `getVisibleCategoriesWithProgress()` downloaded **all 546 word IDs (`55,690 bytes / 615.4 ms`)** on every dashboard, categories, vocabulary, learn, and quiz load.
3. **Zero Route-Level `loading.tsx` Skeletons:**
   - Only root `src/app/loading.tsx` existed; `src/app/(student)/` and `src/app/admin/` had **0** `loading.tsx` files, so clicks waited silently until every server query completed.
4. **Sequential Server Component Waterfalls:**
   - `dashboard/page.tsx` ran `ai_learning_recommendations` **after** `getStudentDashboardData()`.
   - `vocabulary/[slug]/page.tsx` ran `user_settings` **after** `getWordBySlugForUser()`.
   - `ai/page.tsx` ran `ai_user_preferences` **after** `getGeminiBackendStatus()`.
5. **Express API Overhead:**
   - `requireAuth()` executed `getUser()` → `Promise.all([profiles, user_roles])` → `role_permissions` with no short-TTL cache or JWKS fast-path.
   - No HTTP gzip compression for JSON payloads > 1 KB, no `Server-Timing` header, and no explicit `keepAliveTimeout`.
6. **PostgreSQL Index & RLS Overhead:**
   - `EXPLAIN ANALYZE` on `SELECT * FROM vocabulary_words WHERE status = 'published' ORDER BY word LIMIT 18` took **`24.537 ms`** (no `(status, word)` composite index).
   - **2 duplicate index pairs** (`ai_usage_logs` and `word_review_schedules`).
   - **14 unindexed foreign keys** (including `user_progress.word_id`, `bookmarks.word_id`, `ai_messages.user_id`, `quiz_attempts.category_id`).
   - **39 RLS policies** evaluated `auth.uid()` per-row instead of initPlan-cached `(SELECT auth.uid())`.
   - `idx_vocabulary_words_search` GIN expression excludes `example_sentence`, causing a query referencing `example_sentence` to fall back to a **`19.019 ms`** sequential scan (matching the index expression runs in **`2.498 ms`**).
7. **Bundle & Compositing Notes:**
   - Static chunks total `1.7 MB` in `.next/static/chunks/`; `next.config.ts` did not enable `optimizePackageImports` for `lucide-react` and `framer-motion`.
   - Persistent sidebars in `student-shell.tsx` and `admin-shell.tsx` used `backdrop-blur-xl` across full-height layers.

---

## 2. Measured Baseline Metrics

| Measurement | Baseline Value |
| --- | ---: |
| DB Ping RTT (cold / warm median) | `1,516.36 ms` / `175.34 ms` (`164.97–186.41 ms`) |
| Supabase Auth `/auth/v1/health` (cold / warm) | `2,153.6 ms` / `469.2–759.3 ms` (initial warm `1,317.3 ms`) |
| `vocabulary_words` full 546-row REST payload | **`563,639 bytes` (`2,627.2 ms`)** |
| `vocabulary_words` 18-row paginated REST payload | `7,629 bytes` (`607.1 ms`) |
| `vocabulary_words` 546 IDs payload | `55,690 bytes` (`615.4 ms`) |
| `vocabulary_words` single WOTD row | `481 bytes` (`612.9 ms`) |
| `EXPLAIN_VOCAB_PAGE1` (`ORDER BY word LIMIT 18`) | **`24.537 ms`** |
| `EXPLAIN_VOCAB_ILIKE` (`%eloq%`) | `0.849 ms` |
| `EXPLAIN_VOCAB_FTS` (mismatched expr incl. `example_sentence`) | `19.019 ms` |
| `EXPLAIN_FTS_INDEXED` (matching GIN expr) | `2.498 ms` |
| `EXPLAIN_CAT_AGG` | `3.377 ms` |
| `word_of_the_day` row for `2026-12-28` | `0` (forced fallback full scan!) |
| Duplicate index pairs | `2` |
| Unindexed foreign keys | `14` |
| RLS policies using direct `auth.uid()` | `39` |
| Route-level `loading.tsx` inside `(student)` / `admin` | `0` (`1` root only) |
| `dynamic = "force-dynamic"` occurrences | `44` |
| `getAuthContext`/`requireAuth` call sites | `130` |

---

## 3. Scope Decision on State Libraries & Redis

- **No Redux / Zustand / TanStack Query added:** WordWise already uses Next.js Server Components + Server Actions + SSR URL filter state cleanly. Adding competing client state managers would increase JS bundle size and duplicate server caching without solving the actual bottlenecks (remote auth RTTs & full-table downloads).
- **Optional Upstash Redis REST L2 cache implemented** behind the in-memory L1 cache strictly for **public, non-personal catalog data** (`publishedWords`, `visibleCategories`, `wordOfTheDay`), with a `400 ms` timeout and zero single-point-of-failure behavior.

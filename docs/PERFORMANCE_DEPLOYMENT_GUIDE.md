# WordWise — Performance Deployment Guide

This guide separates **completed local/database changes** from **optional external dashboard configuration**.

---

## 1. Completed Locally & Verified on Live Supabase

- [x] **Database migration `009_performance_indexes_and_rls.sql` applied live** to Supabase project `irbhkqwejiukkavbnaje`:
  - Dropped 2 duplicate indexes (`idx_ai_usage_user_created`, `idx_review_schedules_due`).
  - Created `idx_vocabulary_words_status_word` + 14 missing FK covering indexes.
  - Upgraded all 39 `auth.uid()` RLS policies to `(SELECT auth.uid())` initPlan caching.
- [x] **Next.js 16 auth & catalog optimizations** (`src/lib/auth/session.ts`, `src/lib/supabase/proxy.ts`, `src/lib/cache/catalog-cache.ts`, 7 `loading.tsx` skeletons, parallelized RSC queries, `next.config.ts`).
- [x] **Express 5 API optimizations** (`apps/api/src/middleware/auth.ts`, `apps/api/src/app.ts`, `apps/api/src/server.ts`, `apps/api/src/lib/redis-cache.ts`, `apps/api/src/routes/admin.ts`).
- [x] **All builds, lint, typecheck, and 37/37 tests pass.**

*(Changes have NOT been committed or pushed yet unless you request it.)*

---

## 2. Optional: Provision Upstash Redis (L2 Shared Cache)

WordWise runs cleanly **without Redis** using L1 in-memory cache + PostgreSQL. Provision Upstash Redis when you want shared public catalog caching across multiple Vercel lambdas and Render instances:

1. Create a free/paid Redis database at https://console.upstash.com/ (**select the same region as Supabase**).
2. Copy the **REST URL** and **REST Token** (never commit them to Git!).
3. Add both environment variables to **Vercel** (Settings → Environment Variables) AND **Render** (`apps/api` → Environment):
   ```env
   UPSTASH_REDIS_REST_URL=https://your-instance.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your_upstash_rest_token
   ```
4. Redeploy Vercel and Render.
5. Verify on `GET <render-api-url>/api/v1/health`:
   - `dependencies.redisConfigured` should report `true`.
   - `dependencies.redisHitRatePct` will increment as public catalog lookups warm.

---

## 3. Recommended Vercel & Render Region Alignment (Huge RTT Win)

Our audit measured **~175 ms** RTT from the local machine to Supabase. In production, ensure all three services sit in the **same geographic region**:

- **Supabase:** Check Project Settings → General → Region.
- **Vercel:** Project Settings → Functions → Region (match Supabase region).
- **Render:** Service Settings → Region (match Supabase region).

Expected impact: reduces cold PostgreSQL queries from `~175 ms` RTT to **`~2–10 ms`**.

---

## 4. Recommended Real-User Monitoring

- **Vercel Speed Insights / Web Analytics:** Enable in Vercel Project → Analytics / Speed Insights to measure real-user LCP, INP, CLS, and TTFB across desktop & mobile.
- **Render Logs:** Monitor `[WordWise HTTP Slow]` (requests > `400 ms`), `[WordWise AI]`, and `[WordWise Auth]` structured logs (all strictly secret-free).

---

## 5. Rollback Safety

- If Upstash Redis experiences an outage, unset the two env vars or do nothing — the `400 ms` timeout automatically falls back to L1 + PostgreSQL.
- Migration `009` is non-destructive and strictly preserves all 30 tables, 66 public RLS policies, and 546 published vocabulary words.

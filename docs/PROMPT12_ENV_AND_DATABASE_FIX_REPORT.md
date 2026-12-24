# WordWise 2.0 — Prompt 12 Environment & Database Fix Report

Zero secrets or connection strings appear in this report. No migrations executed, no seeding performed, no `drizzle-kit push` run, and `0000_happy_shatterstar.sql` was **not** applied.

---

## 1. Environment Loading & Credential Alignment (`PASS`)
- **Frontend [`.env.local`](../.env.local):**
  - `NEXT_PUBLIC_SITE_URL=http://localhost:3000`
  - `NEXT_PUBLIC_API_URL=http://localhost:4000`
  - `NEXT_PUBLIC_SUPABASE_URL`: `https://irbhkqwejiukkavbnaje.supabase.co` (`placeholder=false`)
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: configured (`len=46`, `placeholder=false`)
  - `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH=false`
- **Backend [`apps/api/.env`](../apps/api/.env):**
  - `SUPABASE_URL`: `https://irbhkqwejiukkavbnaje.supabase.co` (`placeholder=false` — **now fixed!**)
  - `SUPABASE_PUBLISHABLE_KEY`: configured (`len=46`, `placeholder=false`)
  - `SUPABASE_SECRET_KEY`: configured (`len=41`, `placeholder=false`)
  - `BOOTSTRAP_SUPER_ADMIN_EMAIL`: configured (`len=23`, `placeholder=false`)
  - `GEMINI_API_KEY`: configured (`len=53`, `placeholder=false`), `GEMINI_MODEL=gemini-3.8-flash`
  - `DATABASE_URL`: configured (`protocol=postgresql:`, `host=db.irbhkqwejiukkavbnaje.supabase.co`, `port=5432`, `db=/postgres`, `user=postgres`, `placeholder=false`)
- **Root cause of earlier `Invalid supabaseUrl`:** Earlier `SUPABASE_URL` temporarily held a `postgres://` URI (now fixed), and `scripts/seed/run-seed.mjs` resolved `.env` paths via `process.cwd()` without checking URL protocol before calling `createClient()`.

## 2. Seed Configuration Fix (`PASS`)
- Updated [scripts/seed/run-seed.mjs](../scripts/seed/run-seed.mjs):
  - Resolves `ROOT` using `fileURLToPath(import.meta.url)` instead of `process.cwd()`.
  - Loads `apps/api/.env` first (then `.env.local` fallback).
  - Validates `SUPABASE_URL` matches `https://` and non-placeholder `SUPABASE_SECRET_KEY` before creating clients, printing **missing/invalid variable NAMES only**.
- `npm run seed:verify`: **`PASS`** — 10 categories, 546 unique words (112 legacy v1 preserved), 60 quiz seed questions, 0 errors, 0 duplicates.
- **Live seeding (`npm run seed:all`):** **`BLOCKED`** (intentionally **not** executed because remote `public` schema currently has `0` tables).

## 3. Live PostgreSQL Connection & Target Verification (`PASS`)
Read-only query executed successfully against the live database using `DATABASE_URL` (`postgres` driver, SSL `require`, `prepare: false`):
- `current_database()`: **`postgres`**
- `current_user`: **`postgres`**
- `current_schema()`: **`public`**
- Server version: **`PostgreSQL 17.12`**
- Schemas present: `auth, extensions, graphql, graphql_public, public, realtime, storage, vault`
- **`public` table count:** **`0`** (`(none)`)

## 4. Migration Status (`BLOCKED` — Pending Execution)
- Historical migrations `001`–`007` have **NOT** been applied yet (`0` public tables).
- Do **NOT** apply `apps/api/drizzle/migrations/0000_happy_shatterstar.sql` (auto-generated empty introspection artifact).
- Do **NOT** run `drizzle-kit push`.
- `npm run db:check`: **`PASS`** (`Everything's fine`).

## 5. ESLint Warnings Fix (`PASS`)
- Added `"apps/api/drizzle/**"` to `globalIgnores` in [eslint.config.mjs](../eslint.config.mjs) so generated introspection files do not pollute lint output without weakening any rule.
- `npm run lint`: **`PASS`** (**`0` errors, `0` warnings**).

## 6. Remaining Manual Step
1. Open the Supabase SQL Editor:
   `https://supabase.com/dashboard/project/irbhkqwejiukkavbnaje/sql/new`
2. Paste and click **Run** on [supabase/ALL_MIGRATIONS_001_007.sql](../supabase/ALL_MIGRATIONS_001_007.sql) *(creates all 30 tables, 70 RLS policies, 10 functions, 17 triggers, safe quiz view, `wordwise-avatars` Storage bucket + policies, RBAC roles/permissions, and 112 legacy words)*.
3. Reply **"migrations run"** — I will immediately verify all 30 live tables & security objects, run `npm run seed:all` (546 words, 10 categories, 60 quizzes), test Drizzle live queries, and execute full Auth/RBAC/Storage/IDOR/browser QA.

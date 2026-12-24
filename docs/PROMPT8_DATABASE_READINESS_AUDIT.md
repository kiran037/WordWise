# WordWise 2.0 — Prompt 8 Drizzle & Supabase Database Readiness Audit

**Audit Mode:** Strictly **read-only**. Zero migrations executed, zero seeding performed, zero SQL migrations modified, zero credentials exposed.

## Final Verdict: **SAFE TO MIGRATE**
*(Supabase SQL baseline `001`–`008` is clean, non-destructive, syntactically verified, and ready to execute against the confirmed-empty remote project `irbhkqwejiukkavbnaje.supabase.co`. Note the **important Drizzle & category findings** below before running future Drizzle Kit commands or expecting exactly 10 rows in `vocabulary_categories`.)*

---

## 1. Historical Migrations `001`–`008` Inspection (`PASS`)
All 8 files in `supabase/migrations/` were verified read-only:
- **Destructive / non-transactional SQL scan:** **CLEAN** — zero `DROP TABLE`, `TRUNCATE`, `DELETE FROM`, or `CREATE INDEX CONCURRENTLY` statements anywhere in `001`–`008`.
- **Syntax & delimiter check:** Balanced `$$` dollar-quotes and parentheses (`0` syntax issues).
- **Dependency ordering:**
  1. `001_initial_schema.sql` — 15 core tables + `set_updated_at()`.
  2. `002_rls_and_storage.sql` — 3 non-recursive `SECURITY DEFINER` helpers, profile guard, `handle_new_user()`, RLS on all 15 tables, `wordwise-avatars` Storage bucket + 4 Storage policies.
  3. `003_seed_rbac.sql` — 3 DB roles, 17 permissions, role mappings, **7 legacy categories**.
  4. `004_seed_vocabulary.sql` — **112 legacy vocabulary words** (`ON CONFLICT (legacy_id)`).
  5. `005_phase2_enhancements.sql` — category metadata, word `slug`/synonyms/antonyms/status, `word_of_the_day`, `platform_settings`, server-graded quiz columns, `protect_feedback_internal_notes()`, `prevent_last_super_admin_removal()`.
  6. `006_ai_platform.sql` — 12 AI/SR/daily-plan tables + 10 `ai_feature_config` rows + RLS.
  7. `007_prompt4_audit_and_expanded_schema.sql` — `detailed_definition`, `display_order`, expanded CEFR difficulty `CHECK` constraints, **non-partial** `uq_vocabulary_words_slug` unique index (critical fix for `ON CONFLICT (slug)`!), `quiz_seed_questions`, tightened `quiz_questions` SELECT policy, `student_active_quiz_questions` view, `protect_quiz_question_integrity()`, `protect_completed_quiz_attempt()`, performance indexes.
  8. `008_seed_expanded_catalog.sql` — **10 canonical categories**, **546 unique words** (`112` via `ON CONFLICT (legacy_id)`, `434` via `ON CONFLICT (slug)`), **60 quiz seed questions** (`ON CONFLICT (seed_key)`).
- **Minor low-severity note:** `daily_learning_plans.difficulty` (`006_ai_platform.sql`) still restricts to `('Easy','Medium','Hard','Mixed')`. Does not break migration or current UI, but can be expanded later if CEFR labels are introduced in daily plans.

---

## 2. `ALL_MIGRATIONS_001_007.sql` Bundle Verification (`PASS`)
- Compared byte-for-byte against `concat(001..007)`:
  - **Exact match:** **`true`**
  - **Size:** `168,695` bytes
  - **SHA-256 prefix:** `7395a62732d30133`
- Contains every required DDL/RLS/function/trigger/view/storage/RBAC/legacy-word statement from `001` through `007`.

---

## 3. Is Migration `008` Missing from the Bundle? (`YES — INTENTIONAL`)
- `ALL_MIGRATIONS_001_007.sql` covers `001`–`007` only (`800,637`-byte `008_seed_expanded_catalog.sql` is separate).
- **Recommended path (choose ONE — both are idempotent and produce identical results):**
  - **Option A (recommended):** Run `ALL_MIGRATIONS_001_007.sql` in Supabase SQL Editor, then run **`npm run seed:all`** locally (uses `supabase/seed/*.json` in safe 50-row batches with inserted/skipped/failed logs).
  - **Option B:** Run `ALL_MIGRATIONS_001_007.sql`, then run `008_seed_expanded_catalog.sql` in Supabase SQL Editor.
- **Important category-count finding (no data loss, expected behavior):**
  - `003_seed_rbac.sql` inserts **7 legacy category slugs** (`daily-english`, `academic-english`, `professional-english`, `advanced-vocabulary`, `personality-and-emotions`, `communication`, `commonly-confused-words`).
  - `008_seed_expanded_catalog.sql` (and `seed:all`) upserts **10 canonical category slugs** (3 overlap + 7 new). All 112 legacy words get reassigned cleanly onto the 10 canonical slugs via `ON CONFLICT (legacy_id) DO UPDATE SET category_id = EXCLUDED.category_id`.
  - Result: **`vocabulary_categories` will contain `14` rows** (10 populated canonical categories + 4 empty legacy categories: `academic-english`, `advanced-vocabulary`, `personality-and-emotions`, `communication`). Admins may optionally hide or delete those 4 empty categories afterwards.

---

## 4. Drizzle Schema vs SQL Schema Comparison (`30/30` Columns Match)
Programmatically diffed every table exported from `apps/api/dist/db/schema/index.js` against SQL migrations `001`–`007`:
- **Exact column-name parity:** **`30/30` tables, `0` missing columns, `0` extra columns.**
- **Supabase Auth untouched:** `auth.users` is **not** recreated in Drizzle.
- **SQL-only objects intentionally kept in PostgreSQL (NOT mirrored in Drizzle TypeScript):**
  - `118` `CHECK` constraints
  - `24` foreign keys referencing `auth.users(id)`
  - `1` expression unique index (`uq_vocabulary_words_lower_word` on `lower(word)`)
  - `1` GIN full-text index (`idx_vocabulary_words_search`)
  - `10` SQL/PL/pgSQL functions
  - `17` triggers
  - `1` view (`student_active_quiz_questions`)
  - `70` RLS policies (covering **30/30 tables**)
  - `1` Storage bucket (`wordwise-avatars`, 2 MB, `jpeg`/`png`/`webp`) + `4` Storage policies

> [!WARNING]
> Because those constraints, triggers, views, RLS policies, and Storage rules live strictly in SQL migrations, **NEVER run `drizzle-kit push`** against Supabase, and **never execute generated SQL that drops or recreates existing tables**.

---

## 5. Triggers, Views, Functions, RLS Policies & Permissions
- **Functions (10):** `set_updated_at`, `is_account_active`, `has_role`, `has_permission`, `protect_profile_sensitive_columns`, `handle_new_user`, `protect_feedback_internal_notes`, `prevent_last_super_admin_removal`, `protect_quiz_question_integrity`, `protect_completed_quiz_attempt`.
- **Triggers (17):** All `DROP TRIGGER IF EXISTS` guards verified.
- **Views (1):** `student_active_quiz_questions` (exposes safe non-secret quiz columns only).
- **RLS Policies (70):** Enabled on **30/30** public tables; non-recursive `SECURITY DEFINER` helpers pinned to `SET search_path = public`.

---

## 6. Drizzle Migration Configuration Safety (`PASS`)
- [apps/api/drizzle.config.ts](../apps/api/drizzle.config.ts):
  - `schema`: `./src/db/schema/index.ts`
  - `out`: `./drizzle/migrations` (**completely separate** from `supabase/migrations/`)
  - `schemaFilter`: `["public"]` (ignores `auth`, `storage`, `extensions`, etc.)
  - `strict: true`, `verbose: true`
  - Tracks future Drizzle migrations in `drizzle.__drizzle_migrations`, avoiding any conflict with Supabase's migration tracking.

---

## 7. RLS-Scoped Supabase Client vs Drizzle Authorization (`PASS` with Explicit Contract)
- **Fallback preserved:** When `DATABASE_URL` is unset, `apps/api` seamlessly uses the **RLS-scoped Supabase user client** (`createUserSupabaseClient(req.auth.accessToken)`).
- **CRITICAL security reality for Drizzle:** When `DATABASE_URL` uses Supabase's default `postgres` owner/superuser role, **Drizzle bypasses PostgreSQL RLS at the connection level**. Authorization therefore depends on **application-layer enforcement**:
  - Every route in [student.ts](../apps/api/src/routes/student.ts) runs `requireAuth` (JWT verified via `supabase.auth.getUser(token)`).
  - Every user-scoped query in [queries.ts](../apps/api/src/db/queries.ts) strictly filters by the authenticated `userId` (`eq(bookmarks.userId, userId)`, `eq(userProgress.userId, userId)`, `eq(quizAttempts.userId, userId)`).
  - `drizzleGetSafeQuizAttempt()` omits `correctAnswer` and `explanation` while `status = 'in_progress'`.
  - **Best-practice defense-in-depth (optional hardening):** For future production deployments, consider connecting runtime Drizzle via a dedicated non-superuser PostgreSQL role rather than the `postgres` owner role.

---

## 8. `DATABASE_URL` Status & Recommended Supabase Connection Option
- **Current status:** **NOT YET SET** in `apps/api/.env` (`false`). Confirmed absent from frontend `.env.local`.
- **Which Supabase URI to use** (**Supabase Dashboard → Project Settings → Database → Connection string → URI**):
  - **Runtime (`apps/api` Express server):** Use **Transaction Pooler (Supavisor, port `6543`)** — `apps/api/src/db/client.ts` already sets `prepare: false` and `ssl: "require"` specifically for this pooler!
  - **Drizzle Kit (`db:introspect`, `db:migrate`, `db:studio`):** Use **Session Pooler or Direct connection (port `5432`)**, because transaction pooling (`6543`) does not support all DDL/session-level introspection commands.
  - Keep `DATABASE_URL` **strictly** in `apps/api/.env` (never in root `.env.local`).

---

## 9. Live Remote Supabase State (Read-Only Verified)
Checked live via `GET /rest/v1/`, `auth.admin.listUsers()`, and `storage.listBuckets()` on `irbhkqwejiukkavbnaje.supabase.co` (**no mutations performed**):
- **PostgREST HTTP status:** `200`
- **Existing public tables:** **`0`** (`(none)`)
- **Existing auth users:** **`0`**
- **Existing storage buckets:** **`0`** (`(none)`)
- **Conclusion:** No historical migration has been applied remotely yet — completely clean baseline.

---

## 10. Prioritized Manual Action Checklist
1. **[P0 — Required]** Open Supabase SQL Editor for `irbhkqwejiukkavbnaje` (`https://supabase.com/dashboard/project/irbhkqwejiukkavbnaje/sql/new`), paste and **Run** [supabase/ALL_MIGRATIONS_001_007.sql](../supabase/ALL_MIGRATIONS_001_007.sql).
2. **[P0 — Required]** Seed the expanded catalog using **one** of:
   - `npm run seed:all` (recommended — batched JSON seeder with counts), **or**
   - Paste and run `008_seed_expanded_catalog.sql` in Supabase SQL Editor.
3. **[P1 — Required for Drizzle]** Add `DATABASE_URL` (Transaction Pooler port `6543` for runtime; Session/Direct port `5432` when running `db:introspect` / `db:migrate`) to `apps/api/.env` **only**.
4. **[P1 — Recommended]** Register & email-verify your designated Super Admin email, then run `node scripts/provision-super-admin.mjs`.
5. **[P2 — Optional cleanup]** In Admin → Categories, hide or remove the 4 empty legacy categories (`academic-english`, `advanced-vocabulary`, `personality-and-emotions`, `communication`) left over from `003_seed_rbac.sql`.
6. **[P2 — Future improvement]** Expand `daily_learning_plans.difficulty` `CHECK` constraint if CEFR labels are adopted for daily plans, and consider a least-privilege non-owner DB role for runtime Drizzle connections.
7. **[P3 — Verification]** Reply **"migrations run"** so we can immediately execute live row-count verification, Auth/RBAC/Storage/IDOR tests, and full authenticated browser E2E testing (Prompt 6 Phases 3–13).

# WordWise 2.0 — Drizzle ORM & Drizzle Kit Guide

## 1. Architecture Overview
- **PostgreSQL Driver & ORM:** `drizzle-orm` + `postgres` (postgres.js) + `drizzle-kit` installed exclusively inside `apps/api`.
- **Single source of truth for Auth & Storage:** **Supabase Auth** (`auth.users`, JWT verification) and **Supabase Storage** (`wordwise-avatars`) remain untouched. Drizzle **never** recreates `auth.users`.
- **Dual-layer security:** Every user-scoped Drizzle query requires an authenticated `userId` verified by `requireAuth` middleware. Supabase PostgreSQL RLS policies, security-definer helpers, triggers, and views remain enabled and untouched.

## 2. Folder Structure
```text
apps/api/
├── drizzle.config.ts           # Reads DATABASE_URL from apps/api/.env; outputs to ./drizzle/migrations
└── src/db/
    ├── index.ts                # Public barrel export
    ├── client.ts               # Lazy postgres.js pool (prepare: false, SSL auto) + closeDb()
    ├── relations.ts            # Typed Drizzle relations across all FKs
    ├── types.ts                # InferSelectModel / InferInsertModel types
    ├── queries.ts              # User-scoped type-safe query helpers & transactions
    └── schema/
        ├── index.ts            # Exports all 30/30 tables
        ├── auth-rbac.ts        # profiles, roles, permissions, role_permissions, user_roles
        ├── vocabulary.ts       # vocabulary_categories, vocabulary_words, word_of_the_day, user_progress, bookmarks
        ├── quizzes.ts          # quiz_attempts, quiz_questions, quiz_seed_questions
        ├── platform.ts         # user_settings, user_activity, feedback, admin_audit_logs, platform_settings
        └── ai.ts               # 12 AI, spaced-repetition & daily learning plan tables
```

## 3. Environment Configuration
Add `DATABASE_URL` **only** to `apps/api/.env` (never to root `.env.local`!):
```env
# Supabase Dashboard -> Project Settings -> Database -> Connection string (URI)
# Runtime (Transaction Pooler, port 6543 — client uses `prepare: false` automatically):
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres

# Migrations / Drizzle Kit introspection (Session Pooler or Direct URI, port 5432):
# DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
```
- SSL defaults to `"require"` for all non-local hosts and `false` only for `localhost`/`127.0.0.1`.
- Graceful shutdown calls `await closeDb()` on `SIGTERM` and `SIGINT`.
- Never log `DATABASE_URL` or commit `.env` files.

## 4. Migration Strategy (Historical vs Future)
| Migration Type | Location | Tracking | Rule |
| --- | --- | --- | --- |
| **Historical baseline (`001`–`008`)** | `supabase/migrations/` | Supabase SQL Editor / `supabase_migrations` | **Immutable.** Never rewrite, delete, or regenerate. |
| **Future schema changes** | `apps/api/drizzle/migrations/` | `drizzle.__drizzle_migrations` | Generated via `npm run db:generate`; reviewed before `npm run db:migrate`. |

### Establishing a Safe Baseline
1. Apply historical SQL migrations `001`–`007` (via `supabase/ALL_MIGRATIONS_001_007.sql`) and seed via `npm run seed:all` (or `008_seed_expanded_catalog.sql`).
2. Configure `DATABASE_URL` (port `5432`) in `apps/api/.env`.
3. Inspect remote schema without modifying anything: `npm run db:introspect` (or compare against `src/db/schema/`).
4. Only generate new Drizzle migrations **after** the baseline exists; never run generated SQL that attempts to recreate existing tables.

## 5. Common Commands (from Repository Root)
| Command | Purpose |
| --- | --- |
| `npm run db:generate` | Generate a new SQL migration from edits to `apps/api/src/db/schema/*`. |
| `npm run db:check` | Check consistency of Drizzle migration journal/snapshots. |
| `npm run db:migrate` | Apply pending Drizzle migrations in `apps/api/drizzle/migrations/`. |
| `npm run db:introspect` | Pull remote PostgreSQL schema via `drizzle-kit pull` for inspection. |
| `npm run db:studio` | Launch Drizzle Studio locally (`https://local.drizzle.studio`). |

## 6. Drizzle Studio (Local Dev Only)
```bash
npm run db:studio
```
- **Never** expose Drizzle Studio on a public host or connect it to production without explicit read-only credentials.

## 7. Security, Rollback & Recovery
- **Quiz answer protection:** `drizzleGetSafeQuizAttempt()` explicitly selects only non-secret columns (`id`, `order_index`, `question_type`, `prompt_text`, `options`, `selected_answer`, `answered_at`) while `status = 'in_progress'`.
- **RBAC preservation:** Express `requireAuth`, `requireRole`, and `requirePermission` run before every Drizzle query.
- **Rollback guidance:** Take a Supabase database snapshot before production migrations. Prefer additive, backward-compatible migrations (new nullable columns before constraints) rather than destructive `DROP` statements.

# WordWise 2.0 — PostgreSQL Database Design

All SQL migrations live in `supabase/migrations/` and are ordered for safe, repeatable execution:

1. `001_initial_schema.sql` — 15 normalized tables, constraints, indexes, `updated_at` triggers.
2. `002_rls_and_storage.sql` — Non-recursive `SECURITY DEFINER` RBAC helpers, profile tampering guard, signup trigger, RLS policies, and `wordwise-avatars` Storage bucket & policies.
3. `003_seed_rbac.sql` — Idempotent seed of `roles`, `permissions`, `role_permissions`, and 7 `vocabulary_categories`.
4. `004_seed_vocabulary.sql` — Idempotent seed of all **112 existing words** generated from `js/data.js` (`npm run seed:vocabulary`).
5. `005_phase2_enhancements.sql` — Adds `slug`/`synonyms`/`antonyms`/`extra_examples`/`image_url`/`status` on `vocabulary_words`, `icon`/`color`/`is_visible` on `vocabulary_categories`, `word_of_the_day`, `platform_settings`, server-graded quiz columns on `quiz_attempts`/`quiz_questions`, pronunciation prefs on `user_settings`, private `feedback.internal_notes` guard, and `prevent_last_super_admin_removal()` trigger.

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "extends (id)"
  AUTH_USERS ||--|| USER_SETTINGS : "has"
  AUTH_USERS ||--o{ USER_ROLES : "assigned"
  ROLES ||--o{ USER_ROLES : "grants"
  ROLES ||--o{ ROLE_PERMISSIONS : "maps"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "included in"

  VOCABULARY_CATEGORIES ||--o{ VOCABULARY_WORDS : "contains"
  AUTH_USERS ||--o{ USER_PROGRESS : "tracks"
  VOCABULARY_WORDS ||--o{ USER_PROGRESS : "measured by"
  AUTH_USERS ||--o{ BOOKMARKS : "saves"
  VOCABULARY_WORDS ||--o{ BOOKMARKS : "bookmarked in"

  AUTH_USERS ||--o{ QUIZ_ATTEMPTS : "completes"
  QUIZ_ATTEMPTS ||--o{ QUIZ_QUESTIONS : "records"
  VOCABULARY_WORDS |o--o{ QUIZ_QUESTIONS : "tests"

  AUTH_USERS ||--o{ USER_ACTIVITY : "generates"
  AUTH_USERS |o--o{ FEEDBACK : "submits"
  AUTH_USERS |o--o{ ADMIN_AUDIT_LOGS : "performs"
```

## 2. Table Summary (15 Core Tables)

| Table | Primary Key | Key Foreign Keys | Key Constraints & Indexes |
| --- | --- | --- | --- |
| `profiles` | `id uuid` | `auth.users(id) ON DELETE CASCADE` | `email UNIQUE`, `account_status IN ('active','suspended','pending')`, index on `email`, `account_status` |
| `roles` | `id uuid` | — | `name UNIQUE CHECK IN ('student','admin','super_admin')` |
| `permissions` | `id uuid` | — | `name UNIQUE` (17 granular permissions) |
| `role_permissions` | `id uuid` | `roles(id)`, `permissions(id)` | `UNIQUE (role_id, permission_id)` |
| `user_roles` | `id uuid` | `auth.users(id)`, `roles(id)`, `assigned_by -> auth.users(id)` | `UNIQUE (user_id, role_id)` |
| `vocabulary_categories` | `id uuid` | — | `name UNIQUE`, `slug UNIQUE` |
| `vocabulary_words` | `id uuid` | `category_id -> vocabulary_categories(id)`, `created_by -> auth.users(id)` | `legacy_id UNIQUE`, `lower(word) UNIQUE`, `difficulty IN ('Easy','Medium','Hard')`, GIN full-text index |
| `user_progress` | `id uuid` | `user_id -> auth.users(id)`, `word_id -> vocabulary_words(id)` | `UNIQUE (user_id, word_id)`, `times_reviewed >= 0`, partial index on learned rows |
| `bookmarks` | `id uuid` | `user_id -> auth.users(id)`, `word_id -> vocabulary_words(id)` | `UNIQUE (user_id, word_id)` |
| `quiz_attempts` | `id uuid` | `user_id -> auth.users(id)` | `correct_answers + incorrect_answers = total_questions`, `score_percentage 0..100`, index `(user_id, completed_at DESC)` |
| `quiz_questions` | `id uuid` | `quiz_attempt_id -> quiz_attempts(id) CASCADE`, `word_id -> vocabulary_words(id) SET NULL` | `question_type IN ('meaning','word','sentence','synonym','antonym')` |
| `user_settings` | `id uuid` | `user_id UNIQUE -> auth.users(id)` | `theme IN ('light','dark','system')`, `daily_goal 1..100`, `preferred_difficulty` |
| `user_activity` | `id uuid` | `user_id -> auth.users(id)` | Index `(user_id, created_at DESC)`, `metadata jsonb` |
| `feedback` | `id uuid` | `user_id -> auth.users(id) SET NULL` | `status IN ('open','in_review','resolved','dismissed')`, index `(status, created_at DESC)` |
| `admin_audit_logs` | `id uuid` | `actor_user_id -> auth.users(id) SET NULL` | Immutable append-only; indexed on `(actor_user_id, created_at DESC)` & `(target_type, target_id)` |

## 3. Preserving Existing Vocabulary Fields

`vocabulary_words` explicitly preserves **all 9 fields** from legacy `js/data.js`:
- `id` → `legacy_id` (maps old numeric Local Storage IDs accurately)
- `word` → `word`
- `meaning` → `definition`
- `explanation` → `explanation`
- `pronunciation` → `pronunciation`
- `partOfSpeech` → `part_of_speech`
- `example` → `example_sentence`
- `difficulty` → `difficulty`
- `category` → normalized via `category_id` referencing `vocabulary_categories`

User passwords are **never** stored in any application table—Supabase Auth (`auth.users`) manages credentials and hashing.

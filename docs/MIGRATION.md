# WordWise 2.0 — Existing Data Migration Strategy

This document explains how all existing data from the v1 HTML/CSS/Vanilla JS application is safely migrated to **Supabase PostgreSQL** without losing a single vocabulary entry or overwriting local learner data.

## 1. Legacy v1 Data Audit

| Source | Key / Structure | Preserved Count / Format |
| --- | --- | --- |
| `js/data.js` | `WordWise.WORDS` | **112 unique words**, 7 categories (16 each), 9 fields: `id`, `word`, `pronunciation`, `partOfSpeech`, `meaning`, `explanation`, `example`, `difficulty`, `category` |
| `localStorage` | `wordwise_learned_words` | JSON array of numeric legacy IDs (e.g., `[1, 4, 12]`) |
| `localStorage` | `wordwise_bookmarked_words` | JSON array of numeric legacy IDs |
| `localStorage` | `wordwise_quiz_history` | JSON array of `{ id, date, score, total, percentage, difficulty }` (max 100) |
| `localStorage` | `wordwise_theme` | Plain string (`"light"` or `"dark"`) |
| `localStorage` | `wordwise_preferences` | JSON object `{ sidebarCollapsed, vocabViewMode }` |

## 2. Vocabulary & Category Migration (Repeatable SQL)

1. Run `supabase/migrations/003_seed_rbac.sql` to create the 7 normalized categories (`ON CONFLICT (slug) DO NOTHING`).
2. Whenever `js/data.js` is updated, regenerate the SQL seed:
   ```bash
   npm run seed:vocabulary
   ```
   This runs `scripts/generate-vocabulary-seed.mjs` and writes `supabase/migrations/004_seed_vocabulary.sql`, preserving every `legacy_id` with `ON CONFLICT (legacy_id) DO UPDATE`.
3. Execute `004_seed_vocabulary.sql` in Supabase SQL Editor or via `supabase db push`—running it repeatedly never creates duplicates.

## 3. Learner Local Storage Import Strategy (Implemented in Phase 2)

Because legacy `localStorage` data is anonymous (not tied to a user account), migration **never runs silently** and **never deletes local data**:

1. After a user signs in, a migration banner detects any legacy keys present in the browser (`wordwise_learned_words`, `wordwise_bookmarked_words`, `wordwise_quiz_history`, `wordwise_theme`).
2. The user explicitly clicks **Import Local Progress to My Account** (or skips).
3. The server looks up `vocabulary_words.id` for each numeric `legacy_id` and validates every record with Zod:
   - `user_progress`: `UPSERT ... ON CONFLICT (user_id, word_id)` (preserves `is_learned = true` if already learned).
   - `bookmarks`: `INSERT ... ON CONFLICT (user_id, word_id) DO NOTHING`.
   - `quiz_attempts`: deduplicated by `(user_id, completed_at, total_questions, correct_answers)` before insertion so retries are 100% safe.
   - `user_settings`: updates `theme` only if the user hasn't customized cloud settings yet.
4. Original `localStorage` keys remain intact until the user manually clears them or confirms a reset.
5. For historical quiz records imported from v1, the importer clearly displays a summary of imported vs. skipped (duplicate) rows.

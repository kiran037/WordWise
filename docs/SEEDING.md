# WordWise 2.0 — Repeatable Seed System & Content Catalog

WordWise ships with a validated, repeatable, idempotent seed catalog containing **zero fake users, zero fake quiz history, zero fake progress, and zero fake analytics**.

## Current Catalog Totals (Offline Verified via `npm run seed:verify`)
- **Categories:** 10 (`Daily English`, `Business English`, `Academic Vocabulary`, `Advanced English`, `Idioms and Phrases`, `Synonyms and Antonyms`, `Commonly Confused Words`, `Communication and Conversation`, `Emotions and Personality`, `Professional English`)
- **Unique Vocabulary Words:** **546**
  - **112 legacy v1 words** preserved intact from `js/data.js` (enriched with `detailed_definition` and a 2nd natural example sentence)
  - **434 newly authored curated entries** across all 10 categories and 5 CEFR-aligned difficulty levels (`Beginner`: 73, `Elementary`: 147, `Intermediate`: 162, `Upper Intermediate`: 76, `Advanced`: 88)
- **Verified Quiz Seed Questions:** **60** (4 unique options each, verified `correctAnswer ∈ options`, zero duplicates)

## Generated Files
- `supabase/seed/categories.json`
- `supabase/seed/vocabulary_500.json`
- `supabase/seed/quiz_seed.json`
- `supabase/migrations/008_seed_expanded_catalog.sql` (version-controlled SQL migration, conflict-safe `ON CONFLICT DO UPDATE`)

## Commands
| Command | Requires DB Creds? | Purpose |
| --- | --- | --- |
| `npm run seed:build` | No | Regenerates JSON datasets + migration `008` from `js/data.js` and `scripts/seed/data/*.mjs`. |
| `npm run seed:verify` | No | Validates uniqueness, required fields, ≥2 examples, difficulty/category integrity, and quiz distractor correctness. |
| `npm run seed:categories` | Yes | Idempotently upserts all 10 categories to Supabase PostgreSQL. |
| `npm run seed:vocabulary` | Yes | Idempotently upserts all 546 words in batches of 50 (`ON CONFLICT (slug)`). |
| `npm run seed:quizzes` | Yes | Idempotently upserts all 60 verified quiz seed questions (`ON CONFLICT (seed_key)`). |
| `npm run seed:all` | Yes | Runs `categories` → `vocabulary` → `quizzes` in order. |

## Running Against Live Supabase
1. Apply SQL migrations `001_initial_schema.sql` through `008_seed_expanded_catalog.sql` in order via Supabase SQL Editor (or Supabase CLI).
2. Alternatively, run migrations `001`–`007` and then run `npm run seed:all` with `NEXT_PUBLIC_SUPABASE_URL` (or `SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY` present in `.env.local`.
3. Re-running `npm run seed:all` is safe and never deletes existing user progress, bookmarks, or vocabulary additions.

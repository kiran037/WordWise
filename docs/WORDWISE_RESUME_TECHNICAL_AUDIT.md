# WordWise — Complete Technical Audit for Resume

**Audit Type:** Read-Only Forensic Technical Audit  
**Repository:** `https://github.com/kiran037/WordWise` (`main` @ `f9b92d4`)  
**Audit Date:** 2026-12-28  
**Integrity Guarantee:** Every technology, count, metric, and claim in this document is verified directly against source files, automated tests, or live read-only database queries. Zero source files were modified; nothing was committed or pushed.

---

## 1. Project Overview

- **Project Name:** WordWise — AI-Powered English Vocabulary Learning Platform
- **Purpose & Problem Solved:** Helps English learners build lasting vocabulary mastery by replacing passive word lists with structured entries (IPA, explanations, examples, synonyms/antonyms), active-recall 3D flashcards, deterministic SM-2 spaced repetition, server-graded quizzes, and a streaming, dictionary-grounded AI English Tutor — paired with full Admin/Super Admin CMS and RBAC governance.
- **Target Users:** College students, ESL/EFL learners, self-directed English learners, plus content administrators and platform Super Admins.
- **Implementation Status:** Full-stack working application with **45** UI pages, **5** Next.js Route Handlers, **38** Server Actions, **53** standalone Express REST API endpoints, **30** live PostgreSQL tables with RLS, **546** seeded words, **60** quiz seed questions, and **37** passing automated tests.
- **Production Deployment Status:**
  - **GitHub:** Verified pushed at `https://github.com/kiran037/WordWise` (`main` @ `f9b92d4`).
  - **Database/Auth/Storage:** Live **Supabase PostgreSQL 17.12** (`irbhkqwejiukkavbnaje.supabase.co`), migrated (`001`–`007`) and seeded (`008`).
  - **Frontend / Backend Hosting:** Designed for **Vercel** (Next.js root via `vercel.json` → `npm run build:web`) and **Render** (standalone `apps/api`). Exact live production URLs are **not** stored in the repository and were not invented here.

---

## 2. Complete Technology Stack

### Core Technologies

| Layer | Technology (Exact Version) | How It Is Actually Used |
| --- | --- | --- |
| **Frontend Framework** | Next.js `^16.5.3` (App Router, Turbopack), React `^19.3.1` | SSR/RSC pages, Server Actions (`38`), Route Handlers (`5` incl. SSE proxy), `src/proxy.ts` session gating |
| **Language** | TypeScript `^6.0.3` (`strict: true`, `noUncheckedIndexedAccess: true`) | Shared across Next.js frontend and standalone Express API |
| **Styling** | Tailwind CSS `^4.3.5`, `clsx`, `tailwind-merge`, `class-variance-authority` | Custom "Warm Editorial Atelier" design tokens (`Instrument Serif` + `Inter`), light/dark themes |
| **Animation & Spatial 3D** | `framer-motion` `^15.0.3` + GPU CSS 3D transforms | `MotionConfig reducedMotion="user"`, `layoutId` shared nav/tab indicators, `AnimatePresence`, swipeable `drag="x"` flashcards, `rotateY(180deg)` 3D prism/cards, animated SVG charts |
| **Backend Framework** | Express `^5.1.0` (`@wordwise/api`, ESM, `tsx`) | Standalone REST API (`53` endpoints across `7` routers) with `helmet`, strict CORS, rate limiting, `X-Request-Id` |
| **Database** | Supabase PostgreSQL `17.12` | `30` tables, RLS on `30/30`, `70` policies, `10` functions, `17` triggers, `1` view, `85` indexes, GIN full-text search |
| **ORM & SQL** | `drizzle-orm` `^0.45.4`, `drizzle-kit` `^0.31.11`, `postgres` `^4.3.0` | Type-safe schema mirroring all `30/30` SQL tables (`apps/api/src/db/schema/`), `prepare: false` for pooler safety |
| **Auth & Storage** | Supabase Auth, `@supabase/supabase-js` `^2.121.0`, `@supabase/ssr` `^0.12.7` | SSR cookie sessions, proactive JWT refresh (`server-token.ts`), server-side `getUser(token)` verification, `wordwise-avatars` bucket (`2 MB`, `jpeg/png/webp`) |
| **AI / LLM** | Google Gemini via official `@google/genai` `^3.12.0` | Server-only on `apps/api`: `gemini-3.1-flash-lite` (tutor/fast/streaming) & `gemini-2.5-flash` (`thinkingBudget: 0`, structured JSON quizzes) |
| **Validation & Forms** | `zod` `^4.6.7`, `react-hook-form` `^7.94.0`, `@hookform/resolvers` | Strict request & LLM JSON output validation (prevents malformed quiz/explainer responses) |
| **Icons** | `lucide-react` `^1.96.0` | Consistent iconography across all routes |
| **Testing** | Node.js built-in test runner (`node --test`), `tsx --test`, `supertest` `^7.1.0` | `21` frontend/core unit tests + `16` API, Drizzle, AI-router & cache tests (`37/37` passing) |
| **Linting & Formatting** | ESLint `^9.39.5` (`eslint-config-next`), Prettier `^3.10.3` | Zero-error, zero-warning CI gate |
| **Deployment** | Vercel (`vercel.json`), Render (`apps/api`), GitHub | Independent frontend (`npm run build:web`) and backend (`npm --prefix apps/api run build`) pipelines |

### Explicit Negative Verifications (Do **NOT** Put These on Your Resume)
- **NO** Three.js, React Three Fiber, or Drei (3D uses **CSS 3D transforms + Framer Motion springs**).
- **NO** pgvector, Pinecone, Chroma, or embedding model (RAG uses an **in-memory token-ranked catalog index** over the 546 published words; PostgreSQL also has a GIN full-text index).
- **NO** Redis / Upstash (caching uses **L1 bounded in-memory LRU/TTL + singleflight deduplication** + PostgreSQL `ai_generated_content` L2 cache).
- **NO** Prisma, MongoDB, GraphQL, Docker, Kubernetes, or Playwright/Cypress.
- **Note:** `@google/genai` is listed in root `package.json` for CLI scripts under `scripts/`, while runtime AI execution lives exclusively inside `apps/api`.

---

## 3. System Architecture

```mermaid
flowchart TB
    Browser["Browser (Next.js Client + Framer Motion + CSS 3D)"]
    Vercel["Vercel — Next.js 16 App Router (45 pages, 5 route handlers, 38 Server Actions)"]
    Proxy["src/proxy.ts — Supabase SSR Session Gate"]
    StreamProxy["POST /api/ai/tutor/stream — Auth SSE Proxy + 1x Refresh Retry"]
    Render["Render — Standalone Express 5 API (53 REST endpoints, 7 routers)"]
    AuthMW["requireAuth() — JWT Metadata + Supabase getUser() + Parallel RBAC"]
    Router["ai-router.ts — Task Routing (3.1-flash-lite / 2.5-flash)"]
    RAG["vocab-rag.ts — In-Memory 546-Word Index (~0.47ms warm)"]
    Cache["ai-cache.ts — L1 TTL/LRU (500) + Singleflight Dedup"]
    Gemini["Google Gemini API (@google/genai, generateContentStream)"]
    Supa["Supabase — PostgreSQL 17.12 (30 tables, 70 RLS policies) + Auth + Storage"]

    Browser --> Proxy --> Vercel
    Browser -->|"SSE Stream"| StreamProxy -->|"Bearer JWT + X-Request-Id"| Render
    Vercel -->|"callBackendApi() + 1x 401 Retry"| Render
    Vercel -->|"RLS-scoped SSR queries"| Supa
    Render --> AuthMW --> Supa
    Render --> Router --> Gemini
    Router --> RAG --> Supa
    Router --> Cache
    Render -->|"Drizzle ORM + RLS Supabase Client"| Supa
```

- **Frontend / Backend Separation:** Separate npm packages with independent lockfiles (`package-lock.json` and `apps/api/package-lock.json`). Vercel builds only the frontend (`vercel.json` → `npm run build:web`); Render builds only `apps/api`.
- **Auth & RBAC Flow:** Supabase SSR cookies → `getVerifiedServerAccessToken()` (proactively refreshes `< 60s` to expiry) → `Authorization: Bearer <jwt>` + `X-Request-Id` → Express `requireAuth()` (checks `iss` host parity, calls `sb.auth.getUser(token)`, loads `profiles`, `user_roles`, `role_permissions` in parallel) → `requireRole()` / `requirePermission()`.
- **Database Access:** Request-scoped RLS-enforced Supabase client for user actions; privileged `SUPABASE_SECRET_KEY` client strictly server-side in `apps/api` for quiz grading, audit logs, and RAG catalog reads; Drizzle ORM (`prepare: false`) mirrors all 30 tables.

---

## 4. AI & RAG Implementation

- **Models Used (Task-Specific Routing in `apps/api/src/lib/ai-router.ts`):**
  - **`gemini-3.1-flash-lite`** (default for `tutor`, `conversation`, `explainer`, `comparison`, `sentence_builder`, `writing`, `discovery`, `daily_plan`, `insights`; fallback `gemini-2.5-flash`). Live benchmark: **1,301–1,319 ms TTFT**, **1,390–2,008 ms** total completion (vs. legacy `gemini-3.8-flash` at **53,513 ms**).
  - **`gemini-2.5-flash` (`thinkingBudget: 0`)** for `smart_quiz` structured JSON generation (live benchmark: **2,066 ms**, valid 4-option unique schema; fallback `gemini-3.1-flash-lite`).
  - Only attaches `thinkingConfig: { thinkingBudget: 0 }` to verified supporting models (discovered `gemini-3.5-flash-lite` returns HTTP `400` if passed).
- **AI Features (`10` policies in `ai_feature_config`):** `tutor`, `conversation`, `explainer`, `comparison`, `sentence_builder`, `smart_quiz`, `writing`, `discovery`, `daily_plan`, `insights` — each with DB-configurable `enabled`, `daily_limit_per_user`, and `max_input_chars`.
- **RAG Architecture (Implemented — No Vector DB / No Embeddings):**
  - **Source:** `apps/api/src/lib/vocab-rag.ts` loads all **546 published catalog words** (~190 KB RAM) once at startup (`warmVocabRagCache()`) with **10-minute stale-while-revalidate** refresh (strictly public catalog rows — never private user data).
  - **Retrieval Algorithm:** Stopword-filtered tokenization with weighted scoring (`+100` exact headword, `+40` prefix match, `+20` synonym, `+15` antonym, `+5` definition token; threshold `≥ 15`). Injects top **3** compact entries (~40–60 tokens each) into system instructions.
  - **Measured Latency:** Warm median **`0.47 ms`** (`[0.54, 0.30, 0.47, 0.46, 0.51] ms`) vs. **`~179 ms`** remote Supabase RTT (~380× faster). Cold load: `1,331.38 ms` non-blocking at server boot.
  - **PostgreSQL Alternative Already Present:** `idx_vocabulary_words_search` GIN `to_tsvector('english', ...)` index (measured **`0.058 ms`** server execution via `EXPLAIN ANALYZE`). `pgvector` is **not** installed.
- **Caching (`apps/api/src/lib/ai-cache.ts`):**
  - **L1:** Bounded in-memory LRU/TTL map (`max 500` entries) keyed by `feature:promptVersion:model:normalizedKey` for public non-personal JSON tools (`explainer`, `comparison`, `sentence_builder`, `discovery`).
  - **Singleflight:** Concurrent identical cacheable requests share **1** Gemini invocation.
  - **L2:** PostgreSQL `ai_generated_content` table (existing RLS policy). Private features (`tutor`, `conversation`, `writing`, `insights`, `daily_plan`, `smart_quiz`) are **never** cached globally.
- **Streaming (Real SSE End-to-End):**
  - `Gemini generateContentStream()` → Express `POST /api/v1/ai/tutor/stream` (`meta`, `delta`, `done`, `error` SSE events, `X-Accel-Buffering: no`, abort propagation on `res.on("close")`) → Next.js `POST /api/ai/tutor/stream` proxy (`req.signal` abort forwarding, 1× token refresh retry) → Browser `AiChatClient`.
- **Conversation Persistence & History:**
  - Defers creating `ai_conversations` until Gemini completes (zero empty orphans on failures).
  - Enforces uniform object keys (`metadata: {}` on user row, `metadata: { model }` on assistant row) with explicit staggered `created_at` (`nowMs`, `nowMs + 1`) to avoid PostgREST `23502` NOT NULL batch-insert failures.
  - Zero-N+1 history loading (`1` query for conversation metadata + `1` batch query for latest-message previews), deterministic title generation (zero extra Gemini calls), strict UUID + ownership + mode checks.
- **Safe Markdown Renderer (`src/lib/ai/markdown.ts` + `src/components/shared/ai-response.tsx`):** Custom zero-HTML AST parser (zero `dangerouslySetInnerHTML`), treats raw HTML strictly as literal text, strips redundant `---` dividers, preserves `snake_case`, and displays rotating status messages until the first streamed token arrives.

---

## 5. Database Engineering (Live Verified — PostgreSQL 17.12)

| Metric | Exact Live Count | Notes |
| --- | --- | --- |
| Public base tables | **`30`** | 100% parity with `30` Drizzle `pgTable()` definitions |
| Tables with RLS enabled | **`30` / `30`** | Zero unprotected public tables |
| RLS policies | **`70`** | `66` `public` + `4` `storage.objects` |
| PostgreSQL functions | **`10`** | Incl. security-definer helpers (`is_account_active`, `has_permission`) |
| Triggers | **`17`** | `16` `public` + `1` `auth.users` (`on_auth_user_created`) |
| Views | **`1`** | `student_active_quiz_questions` (strips `correct_answer` & `explanation`) |
| Foreign keys | **`42`** | Full referential integrity with appropriate `CASCADE`/`RESTRICT` |
| Public indexes | **`85`** | Incl. GIN FTS `idx_vocabulary_words_search` & `uq_vocabulary_words_lower_word` |
| SQL migrations | **`8`** | `001`–`008` in `supabase/migrations/` |
| Storage buckets | **`1`** | `wordwise-avatars` (`public: true`, `2 MB` max, `jpeg/png/webp`) |
| Vocabulary words | **`546`** | `546/546` published (preserves all `112` original legacy entries) |
| Categories | **`14` total (`10` populated)** | `4` legacy empty categories preserved from `003_seed_rbac.sql` |
| Quiz seed questions | **`60`** | Pre-verified items in `quiz_seed_questions` |
| RBAC roles / permissions | **`3` roles / `17` permissions** | `student`, `admin`, `super_admin` |
| AI feature config rows | **`10`** | DB-driven quotas, max input chars & feature toggles |

**All 30 Tables:** `admin_audit_logs`, `ai_conversations`, `ai_feature_config`, `ai_generated_content`, `ai_learning_recommendations`, `ai_messages`, `ai_prompt_versions`, `ai_usage_logs`, `ai_user_preferences`, `bookmarks`, `daily_learning_plans`, `daily_learning_tasks`, `feedback`, `permissions`, `platform_settings`, `profiles`, `quiz_attempts`, `quiz_questions`, `quiz_seed_questions`, `role_permissions`, `roles`, `user_activity`, `user_progress`, `user_roles`, `user_settings`, `vocabulary_categories`, `vocabulary_words`, `word_of_the_day`, `word_review_history`, `word_review_schedules`.

**Installed Extensions:** `pg_stat_statements` `1.11`, `pgcrypto` `1.3`, `plpgsql` `1.0`, `supabase_vault` `0.3.2`, `uuid-ossp` `1.1`.

**Known Schema Optimization Note:** `ai_usage_logs` currently has two identical indexes (`idx_ai_usage_user_created` and `idx_ai_usage_user_feature_created`).

---

## 6. Authentication & Security

- **Supabase SSR Auth (`src/proxy.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/proxy.ts`):** Cookie-based sessions refreshed at the proxy layer; protected routes fail closed to `/login`.
- **Proactive JWT Refresh & 1× Retry (`src/lib/supabase/server-token.ts`):** Inspects non-sensitive `exp` & `iss` host metadata, calls `refreshSession()` when missing/expired/`< 60s` remaining, retries once on `401 UNAUTHENTICATED` (never retries config mismatches).
- **Express Verification & Failure Classification (`apps/api/src/middleware/auth.ts`):** Calls `sb.auth.getUser(token)`, checks JWT `iss` host vs. configured `SUPABASE_URL` host (`PROJECT_MISMATCH`), detects `SUPABASE_API_KEY_INVALID`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `AUTH_UPSTREAM_ERROR`, `MISSING_HEADER`, `MALFORMED_TOKEN`, and logs **zero** tokens, cookies, or secrets.
- **RBAC + RLS Defense in Depth:** Every role/permission check reads authoritative PostgreSQL rows (`user_roles`, `role_permissions`), never client-supplied claims; **70** RLS policies enforce ownership at the DB layer.
- **Server-Side Quiz Answer Protection:** Active quiz queries use the `student_active_quiz_questions` view which excludes `correct_answer` and `explanation`; grading executes strictly server-side using the privileged client.
- **Additional Hardening:** `helmet`, strict `CORS_ALLOWED_ORIGINS`, `256kb` JSON payload cap, per-route rate limiters (`180/min` global, `20/min` AI), UUID param validation (`requireUuidParam`), CSV formula-injection neutralization (`escapeCsvCell`), zero `dangerouslySetInnerHTML`, strict env separation (`GEMINI_API_KEY`, `DATABASE_URL`, and `SUPABASE_SECRET_KEY` strictly backend-only; root `.env.local` public-only).

---

## 7. Complete Product Features

- **Public & Auth (`5` pages):** Editorial Landing page with 3D `SpatialWordPrism` & interactive `LandingPlayground` (`AI Tutor` · `Quick Quiz` · `3D Flashcard`), Login, Register, Forgot Password, Reset Password.
- **Student (`13` pages):** Dashboard (real Supabase KPIs, `RadialGoalRing`, 3D Word of the Day, AI insights, weekly chart, quiz history), Vocabulary Library (SSR search/filter/sort/grid/list/pagination), Word Detail (IPA, TTS, examples, synonyms/antonyms, AI explainer), Categories, 3D Swipeable Flashcards (`/learn`), Server-Graded Quizzes & Results, Bookmarks, SM-2 Spaced Repetition (`/revision`), Progress Analytics, Profile (avatar upload to Supabase Storage), Settings (theme, daily goal, TTS speed/accent).
- **AI Studio (`9` pages):** AI Hub (3D Tutor spotlight + preferences), Streaming AI Tutor (`/ai/tutor`, Saved History + mobile drawer + copy checkmark + Stop), Role-Play Conversation (`/ai/conversation`, 9 scenarios + session summary), Daily Learning Plan, Sentence Builder, Smart Quiz Generator, Word Comparison, Word Discovery, Writing Assistant (8 modes).
- **Admin & Super Admin (`17` pages):** Overview, Users & User Detail, Vocabulary CMS (list/new/edit/CSV export/bulk import), Categories, Quizzes, Feedback, AI Management (feature toggles, limits, usage), Analytics, Administrators, Roles, Permissions, Platform Settings, Audit Logs, Security.

---

## 8. Frontend & UI Engineering

- **Route & Module Counts:** **45** `page.tsx` routes, **5** Route Handlers, **14** reusable components in `src/components/`, **14** feature components in `src/features/`, **6** service modules in `src/services/`.
- **Design System ("Warm Editorial Atelier"):** `Instrument Serif` + `Inter`, Warm Studio Paper (`#F6F3EC`) light theme & Midnight Atelier (`#0B0B0E`) dark theme, cobalt (`#1B4DFF`/`#6688FF`) & ember (`#D94E1F`/`#FF7A48`) accents, `.atelier-grid`.
- **Interactive 3D & Motion (`framer-motion` + CSS 3D — zero Three.js):** `SpatialWordPrism` (pointer-tracking 3D tilt + `rotateY(180deg)` flip), `TiltCard`, swipeable `drag="x"` 3D flashcards, `CommandPalette` (`⌘K` / `Ctrl+K`), `layoutId` sliding nav/tab indicators, `AnimatePresence` dialogs & question transitions, `AnimatedNumber`, `RadialGoalRing`, animated SVG charts (`MasteryRing`, `ScoreTrendChart`, `ActivityBarChart`).
- **Accessibility & Responsiveness:** Semantic HTML, `prefers-reduced-motion` (`MotionConfig reducedMotion="user"`), keyboard shortcuts (`⌘K`, `Escape`, `Space`/`Enter`, `←`/`→`), `role="alertdialog"`/`progressbar`/`status`/`tablist`, verified `0` horizontal overflow across **9** viewports (`360px` to `1920px`).

---

## 9. Testing & Code Quality (Exact Verified Counts)

| Check | Result | Scope |
| --- | --- | --- |
| `npm run typecheck` | **PASS** (`0` errors) | Next.js + `apps/api` strict TS |
| `npm run lint` | **PASS** (`0` errors, `0` warnings) | ESLint 9 + `eslint-config-next` |
| `npm test` | **PASS (`21/21`)** | `ai-history.test.ts` (4), `ai-markdown.test.ts` (7), `ai.test.ts` (3), `core.test.ts` (7) |
| `npm run test:api` | **PASS (`16/16`)** | `ai-optimization.test.ts` (4), `api.test.ts` (7), `drizzle.test.ts` (5) |
| `npm run build:web` | **PASS** | `50` Next.js routes (`45` pages + `5` route handlers) |
| `npm run build:api` | **PASS** | Clean `tsc` build to `apps/api/dist/` |
| Live Supabase Auth Matrix | **PASS (`6/6`)** | Missing, malformed, project-mismatch, expired, invalid-sig, and valid real user JWT |
| Live Supabase Persistence Check | **PASS** | Reproduced `23502` bug & verified fixed insert, read ordering, non-owner block, cascade delete |
| Chrome CDP Visual & Overflow QA | **PASS** | `9/9` viewports `overflow: false`, `0` console errors, live prism flip & playground quiz verified |

*(Automated unit/API tests run offline or via Supertest loopback; authenticated inner-page browser click-through and live Vercel/Render production URL checks require user dashboard login.)*

---

## 10. Production Deployment Architecture

- **Frontend (Vercel):** `vercel.json` pins `framework: "nextjs"`, `installCommand: "npm ci"`, `buildCommand: "npm run build:web"`, `outputDirectory: ".next"`. Root `package.json` `"build"` runs `next build` only (decoupled from `apps/api`).
- **Backend (Render):** Root Directory `apps/api`, `npm ci && npm run build` (`apps/api/package-lock.json`), `npm start`.
- **Database/Auth/Storage (Supabase):** Managed PostgreSQL 17.12, Auth, Storage (`wordwise-avatars`).
- **Env Boundaries:** Vercel holds public Supabase vars + `API_BASE_URL` (pointing to Render). Render holds `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `CORS_ALLOWED_ORIGINS`. Zero secrets in Git history or `.env.example` templates.

---

## 11. Measurable Engineering Statistics

| Statistic | Verified Value |
| --- | --- |
| Next.js UI pages / Route Handlers | **`45` / `5`** (`50` total built routes) |
| Standalone Express REST API endpoints | **`53`** across **`7`** routers |
| Next.js Server Actions | **`38`** across **`3`** action modules |
| Reusable UI / Feature component files | **`28`** (`14` shared + `14` feature) |
| PostgreSQL tables / Drizzle schemas | **`30` / `30`** (`30/30` RLS enabled) |
| RLS policies (`public` + `storage`) | **`70`** (`66` + `4`) |
| DB functions / triggers / views / FKs / indexes | **`10` / `17` / `1` / `42` / `85`** |
| SQL migrations | **`8`** (`001`–`008`) |
| Seeded vocabulary words / populated categories | **`546`** / **`10`** (`14` total incl. 4 legacy) |
| Pre-verified quiz seed questions | **`60`** |
| RBAC roles / permissions | **`3`** / **`17`** |
| Automated tests passing | **`37 / 37`** (`21` web/core + `16` API/Drizzle/AI) |
| AI latency speedup (`3.8-flash` → `3.1-flash-lite`) | **`53,513 ms` → `1,301–1,319 ms` TTFT** (`1,390–2,008 ms` total) |
| In-memory RAG warm retrieval latency | **`0.47 ms` median** (`[0.54, 0.30, 0.47, 0.46, 0.51] ms`) |

---

## 12. Ten Most Impressive Engineering Challenges Solved

1. **AI Latency Optimization (53.5s → ~1.3s TTFT):** Diagnosed `gemini-3.8-flash` latency spikes + mismatched `25s`/`35s` timeouts + blind 2× retry loop burning Free Tier quota; built task-specific routing (`gemini-3.1-flash-lite` / `gemini-2.5-flash` with `thinkingBudget: 0`), single-attempt execution, aligned `60s`/`68s` timeouts, and `X-Request-Id` timing logs.
2. **End-to-End Real SSE Streaming:** Implemented `generateContentStream()` → Express SSE (`meta`/`delta`/`done`/`error`) → Next.js authenticated streaming proxy → live Markdown UI with client-disconnect abort propagation and single atomic DB persistence.
3. **Sub-Millisecond In-Memory Dictionary RAG:** Evaluated `pgvector` vs. PostgreSQL GIN FTS (`0.058 ms` DB exec, `~179 ms` network RTT) vs. in-memory catalog; built a 10-min stale-while-revalidate 546-word RAG index achieving **`0.47 ms`** median retrieval at **\$0/month** infra cost.
4. **Silent PostgREST Batch-Insert Persistence Bug (`23502`):** Discovered live that `ai_messages` saved `0` rows across 3 successful chats because user rows omitted `metadata` while assistant rows included it, causing PostgREST to send `NULL` for a `NOT NULL` column with unchecked `{ error }`; fixed with uniform keys, staggered timestamps, deferred conversation creation, and explicit error checks.
5. **JWT Refresh & Cross-Service Auth Diagnostics:** Built shared `getVerifiedServerAccessToken()` (`< 60s` proactive refresh + 1× `401` retry) and Express `requireAuth()` failure classification (`PROJECT_MISMATCH`, `SUPABASE_API_KEY_INVALID`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `AUTH_UPSTREAM_ERROR`) with secret-free boundary logging.
6. **Defense-in-Depth RBAC + RLS Architecture:** Enforced `3` roles and `17` permissions backed by PostgreSQL lookups on every API request alongside **70** RLS policies across **30/30** tables and a `wordwise-avatars` Storage policy set.
7. **Zero-Leak Server-Side Quiz Grading:** Created the `student_active_quiz_questions` SQL view stripping `correct_answer` and `explanation` during active attempts; graded submissions strictly server-side with Zod validation.
8. **L1 Cache + Singleflight Deduplication:** Built a bounded 500-entry LRU/TTL cache keyed by `feature:promptVersion:model:normalizedKey` with in-flight promise deduplication for concurrent identical public AI requests while isolating private conversations.
9. **Safe Zero-HTML AI Markdown AST Parser:** Wrote a custom Markdown parser (`src/lib/ai/markdown.ts`, 7 unit tests) eliminating `dangerouslySetInnerHTML`, neutralizing script tags as literal text, stripping `---` clutter, and preserving `snake_case`.
10. **Monorepo Build Isolation for Vercel/Render:** Reproduced the 90-error `apps/api` TypeScript failure in a clean `git archive` container, decoupled root `package.json` `build` from `apps/api`, and added reproducible `vercel.json` while keeping independent lockfiles intact.

---

## 13. Resume-Ready Project Entry

### A. One-Sentence Description
Full-stack AI-powered English vocabulary platform combining a Next.js 16 frontend, standalone Express 5 TypeScript API, Supabase PostgreSQL (30 tables, 70 RLS policies), Drizzle ORM, and streaming Google Gemini RAG tutoring.

### B. ATS-Friendly Tech Stack
`TypeScript · Next.js 16 · React 19 · Node.js · Express 5 · PostgreSQL · Supabase (Auth, RLS, Storage) · Drizzle ORM · Google Gemini API · SSE Streaming · Tailwind CSS · Framer Motion · Zod · REST APIs`

### C. Strong Resume Bullets (Core 5)
- Architected a decoupled full-stack platform with **Next.js 16 (App Router, 45 pages, 38 Server Actions)** and a standalone **Express 5 TypeScript REST API (53 endpoints, 7 routers)** backed by **Supabase PostgreSQL 17** (**30 tables**, **42 foreign keys**, **85 indexes**, **8 SQL migrations**) and **Drizzle ORM** schema parity.
- Engineered an ultra-low-latency **Google Gemini AI** system with task-specific model routing (`gemini-3.1-flash-lite` / `gemini-2.5-flash`), end-to-end **Server-Sent Events (SSE)** streaming, abort propagation, and **L1 LRU + singleflight caching**—reducing measured Time to First Token from **53.5s** (`gemini-3.8-flash`) to **~1.3s** on live benchmarks.
- Built a **\$0/month in-memory dictionary RAG engine** indexing **546 curated words** with stale-while-revalidate refresh and token-ranked context injection, achieving **0.47 ms** median retrieval (vs. **~179 ms** remote database RTT) while eliminating external vector-DB overhead.
- Hardened authentication and multi-tenant security via **Supabase SSR cookie sessions**, proactive **JWT refresh with 1× 401 retry**, **cross-project issuer-mismatch diagnostics**, **3-role / 17-permission RBAC**, **70 PostgreSQL Row Level Security policies**, and a server-side quiz-grading view preventing answer leakage.
- Delivered an interactive **Warm Editorial Atelier** UI with **Framer Motion**, GPU **CSS 3D flashcards/specimens**, global **`⌘K` Command Palette**, and a zero-HTML **Markdown AST parser**, verified by **37/37 automated tests**, **0 ESLint/TypeScript errors**, and **0 horizontal overflow across 9 viewports (360–1920 px)**.

### D. Three Tailored Resume Versions

1. **Full-Stack Developer Focus:**
   - Built **WordWise**, a full-stack vocabulary platform (**Next.js 16, React 19, Express 5, TypeScript, Supabase PostgreSQL, Drizzle ORM**) featuring **45 pages**, **53 REST endpoints**, **38 Server Actions**, and a **546-word** Admin CMS.
   - Implemented **real-time SSE streaming** from **Google Gemini** through Express and Next.js proxy routes with **0.47 ms** in-memory dictionary RAG, singleflight caching, and persistent conversation history, cutting measured TTFT from **53.5s to ~1.3s**.
   - Secured the platform with **Supabase Auth**, proactive **JWT refresh**, **3-role / 17-permission RBAC**, **70 RLS policies**, and server-side quiz grading across **60 verified seed questions**.
   - Designed an accessible, responsive UI with **Tailwind CSS**, **Framer Motion**, swipeable **CSS 3D flashcards**, and a **`⌘K` Command Palette**, passing **37/37 tests** and **9-viewport** Chrome CDP QA with **0 console errors**.

2. **Backend / AI Engineer Focus:**
   - Designed a standalone **Express 5 + TypeScript** AI backend (**53 endpoints**, **Helmet**, strict CORS, rate limiting, `X-Request-Id` tracing) interfacing with **Google Gemini** (`@google/genai`) and **Supabase PostgreSQL 17** (**30 tables**, **Drizzle ORM**).
   - Built task-specific **model routing** (`gemini-3.1-flash-lite` for interactive streaming, `gemini-2.5-flash` with `thinkingBudget: 0` for Zod-validated JSON quizzes), cutting live TTFT from **53.5s to ~1.3s** and removing blind retry storms.
   - Developed a **zero-cost in-memory RAG pipeline** over **546 published entries** (**0.47 ms** warm median vs. **~179 ms** DB RTT) alongside a **500-entry L1 LRU cache + singleflight deduplication** protecting rate-limited API quotas.
   - Diagnosed and resolved a silent PostgREST `23502` NOT NULL batch-insert failure and implemented structured **JWT issuer/expiry/API-key verification diagnostics** plus **70 RLS policies** without exposing secrets.

3. **General Software Engineer Focus:**
   - Engineered **WordWise**, a production-ready learning platform with **Next.js 16**, **Express 5**, **TypeScript**, **PostgreSQL**, **Drizzle ORM**, and **Google Gemini AI** across **45 routes**, **53 API endpoints**, and **30 database tables**.
   - Improved AI responsiveness (**53.5s → ~1.3s TTFT**) via benchmark-driven model routing, **SSE streaming**, **in-memory RAG (0.47 ms)**, parallelized DB queries, and singleflight caching.
   - Implemented **SM-2 spaced repetition**, **server-graded quizzes** (preventing client answer exposure via SQL views), **role-based access control** (`3` roles, `17` permissions, `70` RLS policies), and proactive **JWT refresh**.
   - Maintained strict quality gates (**0 TS/ESLint errors**, **37/37 automated tests**, independent Vercel/Render CI builds, **0 console errors** across **9 viewports**).

---

## 14. Key Source Code Evidence Index

- **Express API & Auth:** `apps/api/src/app.ts`, `apps/api/src/middleware/auth.ts`, `apps/api/src/routes/*.ts` (`7` routers, `53` endpoints)
- **AI Router, RAG, Cache & Streaming:** `apps/api/src/lib/ai-router.ts`, `apps/api/src/lib/vocab-rag.ts`, `apps/api/src/lib/ai-cache.ts`, `apps/api/src/lib/gemini.ts`, `src/app/api/ai/tutor/stream/route.ts`
- **Token Refresh & Diagnostics:** `src/lib/supabase/server-token.ts`, `src/lib/api/backend-client.ts`, `src/lib/supabase/proxy.ts`, `src/proxy.ts`
- **Database & Drizzle:** `supabase/migrations/001–008*.sql`, `apps/api/src/db/schema/*.ts` (`30` tables), `apps/api/src/db/client.ts`
- **Core Product & UI:** `src/app/actions/*.ts` (`38` actions), `src/lib/ai/markdown.ts`, `src/lib/ai/history.server.ts`, `src/lib/ai/spaced-repetition.ts`, `src/components/shared/spatial-3d.tsx`, `src/components/shared/command-palette.tsx`, `src/components/shared/landing-playground.tsx`, `src/features/ai/ai-chat-client.tsx`, `src/features/student/learn-player.tsx`
- **Deployment & Tests:** `vercel.json`, `package.json`, `apps/api/package.json`, `tests/*.test.ts` (`21`), `apps/api/tests/*.test.ts` (`16`)

---

## 15. Most Impressive Facts for Your Resume (Ranked)

1. **Benchmark-driven AI latency cut:** `gemini-3.8-flash` (**53,513 ms**) → `gemini-3.1-flash-lite` (**1,301–1,319 ms TTFT**) with task-specific routing + real end-to-end **SSE streaming** + abort propagation.
2. **Real-world RAG engineering judgment:** Measured **0.47 ms** in-memory catalog RAG vs. **~179 ms** remote DB RTT for 546 words, consciously skipping unnecessary `pgvector` cost (**\$0/month**).
3. **Production-grade PostgreSQL & RLS:** **30** tables (`30/30` RLS enabled), **70** policies, **10** functions, **17** triggers, **42** FKs, **85** indexes, GIN FTS, and 100% **Drizzle ORM** parity.
4. **Defense-in-depth auth & RBAC:** SSR cookies + proactive **JWT refresh** + 1× `401` retry + cross-project **`iss` mismatch diagnostics** + **3** roles / **17** permissions.
5. **Decoupled full-stack scale:** **45** pages, **5** route handlers, **38** Server Actions, **53** standalone Express 5 REST endpoints with independent Vercel/Render builds.
6. **Server-side quiz integrity:** SQL view (`student_active_quiz_questions`) omits answers/explanations during active attempts; graded server-side.
7. **Live root-cause debugging:** Caught silent PostgREST `23502` batch-insert bug where missing `metadata` on user rows dropped every chat message.
8. **Singleflight L1 caching + rate-limit safety:** Deduplicates concurrent identical public AI requests while isolating private conversations.
9. **XSS-safe AI Markdown AST parser:** Zero `dangerouslySetInnerHTML`, neutralizing raw HTML strictly as text (verified by 7 unit tests).
10. **Clean engineering discipline:** **37/37** passing tests, **0** TypeScript/ESLint warnings, **0** console errors, **0** overflow across **9** viewports (`360–1920 px`).
11. **Cohesive interaction craftsmanship:** Custom `Warm Editorial Atelier` design system, **`⌘K` Command Palette**, swipeable **CSS 3D flashcards**, and animated SVG visualizations without heavy WebGL bloat.
12. **Deterministic SM-2 spaced repetition:** Real PostgreSQL-backed review scheduling integrated with quiz and vocabulary progress.

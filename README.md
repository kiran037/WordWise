# WordWise 2.0 — English Vocabulary Learning Platform

**Project Type:** Educational Web Application (Academic Project)  
**Current Phase:** **Prompt 2 — Complete Full-Stack Application (Implemented)**  
**Next Phase:** Prompt 3 (AI Integration — intentionally NOT included in this phase)

WordWise is a complete full-stack English vocabulary learning platform built with **Next.js 16 (App Router)**, **React 19**, **TypeScript (strict mode)**, **Tailwind CSS v4**, **Lucide Icons**, **Zod v4**, and **Supabase** (PostgreSQL, Authentication, Storage, Row Level Security, `@supabase/ssr`).

*(The original v1 static HTML/CSS/Vanilla JS application in `index.html`, `css/`, `js/`, and `assets/` remains preserved intact.)*

---

## Implemented Experiences

### 1. Public & Authentication
- `/` — Responsive public landing page with light/dark theme toggle
- `/login`, `/register`, `/forgot-password`, `/reset-password` — Full Supabase Auth UI with password visibility toggle, Zod validation, email verification redirect, optional Google OAuth (`NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH=true`), and unconfigured-env guard
- `/auth/callback` — PKCE code exchange with open-redirect protection
- `/api/auth/logout` & `signOutAction` — Server-side sign out

### 2. Student Experience (Server-Auth Protected)
- `/dashboard` — Live Supabase KPIs, daily goal bar, current streak, deterministic Word of the Day, mastery ring, 7-day activity chart, recommended words & categories, recent quiz results, and non-destructive legacy Local Storage migration card
- `/vocabulary` & `/vocabulary/[slug]` — Published word browsing, search (word/definition/explanation/example/synonyms/antonyms), category/difficulty/status filters, sorting (`az`, `za`, `difficulty`, `newest`, `oldest`), pagination, Grid & List views, IPA + Web Speech API pronunciation, related words, learn & bookmark actions
- `/categories` & `/categories/[slug]` — Topic cards with colors, counts, and per-category mastery progress
- `/learn` — Focused flashcard learning session with reveal toggle, audio playback, learned/bookmark controls, and session progress bar
- `/quiz`, `/quiz/[id]`, `/quiz/results/[id]` — 6 question formats (*Definition MCQ*, *Definition → Word*, *Fill in the Blank*, *Synonym*, *Antonym*, *Clue Identification*), configurable source (all / bookmarks / retry incorrect), **server-side grading with zero answer leakage before submit**, score summary & answer review
- `/bookmarks` — Searchable & category-filtered saved words + "Quiz Bookmarked Words" shortcut
- `/progress` — Live mastery stats, SVG score trend chart, weekly activity bars, category breakdown, and quiz history
- `/profile` — Display name editing, `wordwise-avatars` Storage upload/replace/delete (JPG/PNG/WebP, 2 MB limit, unique UUID filename), password change
- `/settings` — Theme, daily goal, preferred difficulty, pronunciation accent/rate/auto-play, notification preferences, legacy Local Storage migration, and feedback submission

### 3. Admin Panel (`admin:dashboard` & granular permissions)
- `/admin` — Live platform overview metrics, recent registrations, most learned & most bookmarked words
- `/admin/users` & `/admin/users/[id]` — Search, status filter, user detail, quiz history, suspend/reactivate (with self-protection & Super Admin guard)
- `/admin/vocabulary`, `/admin/vocabulary/new`, `/admin/vocabulary/[id]/edit` — Full Vocabulary CMS, publish/unpublish/delete, **bulk CSV import** (validation + duplicate skipping + row error summary), and authorized **CSV export** (`/api/admin/vocabulary/export`)
- `/admin/categories` — Create & delete empty categories (blocks orphaning existing words)
- `/admin/quizzes` & `/admin/analytics` — Aggregated quiz performance, challenging words report, and score trend chart
- `/admin/feedback` — Status triage & private internal admin notes (protected by DB trigger)

### 4. Super Admin Control Center (`super_admin` / `roles:manage` / `platform:settings` / `audit:read`)
- `/admin/administrators` — Promote/revoke `admin` & `super_admin` roles (last active Super Admin protected by PostgreSQL trigger!)
- `/admin/roles` & `/admin/permissions` — View effective role permissions & toggle granular `role_permissions`
- `/admin/platform-settings` — Global platform settings (`registration_enabled`, `default_daily_goal`, `maintenance_mode`, `quiz_default_count`)
- `/admin/audit-logs` & `/admin/security` — Immutable append-only audit logs and privilege oversight

---

## SQL Migrations (Execute in Order)

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_rls_and_storage.sql`
3. `supabase/migrations/003_seed_rbac.sql`
4. `supabase/migrations/004_seed_vocabulary.sql` *(112 preserved words from `js/data.js`)*
5. `supabase/migrations/005_phase2_enhancements.sql` *(slugs, synonyms/antonyms, WOTD, server-graded quiz columns, pronunciation prefs, private feedback notes, `platform_settings`, last-Super-Admin trigger)*

---

## Local Commands

```bash
npm install
cp .env.example .env.local
# Add NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

npm run seed:vocabulary   # Regenerate 112-word SQL seed from js/data.js
npm run typecheck         # Strict TypeScript check
npm run lint              # ESLint check
npm test                  # Automated unit tests (Node built-in test runner)
npm run build             # Next.js production build
npm run dev               # Start local dev server at http://localhost:3000
```

See [docs/](docs/) for full architecture, database ER diagram, RBAC matrix, security policies, authentication flow, migration guide, and Vercel deployment instructions.

# WordWise — UI/UX Excellence & Product Polish Report

**Date:** 2026-12-29  
**Scope:** Design system consistency, clutter removal, dark-mode refinement, core learning UX, AI Tutor/Studio polish, and real browser visual QA across desktop and mobile.  
**Backend / Schema Impact:** **None** — zero database schema changes, zero API contract changes, zero auth/RBAC/RLS changes, zero new npm dependencies.

---

## 1. Key Problems Identified (From Real Screenshots & Code Audit)

1. **Empty legacy-migration noise card on every dashboard:** `LegacyMigrationCard` rendered a full-width dashed box (`"No legacy WordWise v1 Local Storage records detected on this browser."`) for users with no legacy data, pushing core learning actions down.
2. **Dark-mode blinding white cards:** Both the Dashboard **Word of the Day** card and the **AI Studio** Tutor spotlight card used `bg-foreground text-background`, inverting into stark white slabs inside the dark obsidian theme. The flipped Flashcard back face had the same issue.
3. **Developer jargon in user-facing UI:** Copy exposed internal implementation details (`"Live progress synced directly from Supabase"`, `"(@google/genai)"`, `"Zod-validated"`, `"Deterministic SM-2 scheduling"`, `"sourced directly from Supabase PostgreSQL"`).
4. **Empty legacy categories polluting student views:** 4 empty (`0`-word) legacy categories showed up as `0/0 (0%)` rows on **Progress**, as wrapping multi-line pill chips on **Flashcards**, and inside dropdown filters on **Vocabulary** / **Bookmarks** / **Quiz**. *(Kept intact inside Admin CMS.)*
5. **AI Tutor auto-scroll clipping on load:** `ai-chat-client.tsx` called `scrollIntoView()` on initial mount whenever a saved conversation opened, scrolling the page header and start of the assistant reply off the top of the viewport.
6. **Inconsistent page headings:** Half the routes used `font-display` editorial serif headers (`Dashboard`, `Vocabulary`, `AI Studio`, `Admin`) while the rest used generic `text-2xl font-extrabold` (`Categories`, `Flashcards`, `Quizzes`, `Progress`, `Bookmarks`, `Smart Revision`, `Profile`, `Settings`).
7. **Progress bar & chart artifacts:** `ProgressBar` rendered a tiny rounded artifact on `0%` widths (`12-progress-light.png`), and `ScoreTrendChart`'s `70%` data label sat close to the `75%` dashed grid line.
8. **Flashcards filter wrap pushing card below the fold:** 14 wrapping category pills consumed 3 rows above the flashcard.

---

## 2. Changes Implemented & Elements Removed

### Shared Design System
- **`src/components/ui/primitives.tsx`:**
  - Added reusable **`PageHeader`** component for cohesive editorial serif hierarchy across all core student and admin pages.
  - Refined **`ProgressBar`** (`h-1.5`, omits inner bar node when value is `0%` — clean zero-artifact track).
- **`src/components/shared/svg-charts.tsx`:** Added `stroke="var(--card)" strokeWidth="4" paintOrder="stroke"` halo behind `ScoreTrendChart` value labels so labels never collide with grid lines.

### Clutter Removed & UX Refined
- **`src/features/student/legacy-migration-banner.tsx`:** Returns `null` when no legacy Local Storage data exists (removes the empty dashed card from every clean browser session).
- **`src/app/(student)/dashboard/page.tsx`:**
  - Moved `AiInsightsCard` **below** the primary Hero → KPIs → Progress/Quizzes flow so the daily goal, next learning action, and Word of the Day sit immediately above the fold.
  - Replaced `bg-foreground text-background` on Word of the Day with intentional dark-mode tonal surfaces (`bg-[#141210] text-[#F6F3EC] dark:bg-[#191B24] dark:text-[#F3EFE6] dark:ring-1`).
  - Dynamic goal copy (`"5 words left to hit today's goal of 5."` / `"Daily goal complete..."`) and accurate populated topic count (`10 active topics`).
- **`src/features/ai/ai-insights-card.tsx`:** Calm secondary surface (`bg-surface/70`, outline action button, jargon-free copy).
- **`src/app/(student)/vocabulary/page.tsx`:** Adopted `PageHeader`, filtered empty `0`-word categories out of the dropdown, added conditional `Reset` link when filters are active.
- **`src/app/(student)/categories/page.tsx`:** Adopted `PageHeader`, filtered out `0`-word empty legacy categories.
- **`src/app/(student)/learn/page.tsx`:** Replaced 3-line wrapping pill cluster with a compact **single-row horizontally scrollable strip** of only the 10 populated categories + `PageHeader`.
- **`src/features/student/learn-player.tsx`:** Refined flipped card back face for dark mode (`bg-[#141210] dark:bg-[#191B24]`).
- **`src/app/(student)/quiz/page.tsx`:** Adopted `PageHeader`, passed only populated categories to `QuizSetupForm`, simplified copy.
- **`src/app/(student)/progress/page.tsx`:** Adopted `PageHeader`, filtered out `0/0` empty categories, removed Supabase jargon.
- **`src/app/(student)/bookmarks/page.tsx`:** Adopted `PageHeader`, filtered out empty categories, removed Supabase jargon.
- **`src/app/(student)/revision/page.tsx`:** Adopted `PageHeader`, removed jargon.
- **`src/app/(student)/profile/page.tsx` & `src/app/(student)/settings/page.tsx`:** Adopted `PageHeader` for full visual consistency.
- **`src/app/(student)/ai/tutor/page.tsx`:** Compact single-line header giving maximum vertical height to the actual conversation and composer.
- **`src/features/ai/ai-chat-client.tsx`:** Fixed initial-mount `scrollIntoView()` bug so opening a saved conversation starts cleanly at the top (only scrolls when sending or appending a new message).
- **`src/app/(student)/ai/page.tsx`:** Adopted `PageHeader`, stripped dev jargon (`@google/genai`, `Zod-validated`, `Deterministic SM-2`), replaced stark dark-mode spotlight slab with refined tonal `#191B24` card.
- **`src/app/admin/page.tsx`:** Adopted `PageHeader`, stripped `"sourced directly from Supabase PostgreSQL"`.
- **`src/app/(public)/page.tsx`:** Replaced stack-heavy closing CTA copy with concise learner-focused value copy (`"Learn fewer words. Remember them longer."`).

---

## 3. Visual QA & Responsive Results (Live Production Build)

Captured via headless Chrome CDP (`deviceScaleFactor: 2`) against the real production build (`next start` + `apps/api`) with anonymized DOM identity (`Alex Morgan` / `alex.morgan@wordwise.app`):

- **Desktop Light & Dark (`1440×900`):** Verified Dashboard (light & dark), Flashcards, Progress, AI Studio (dark), AI Tutor (with real saved conversation loaded).
- **Mobile (`390×844`):** Verified Dashboard mobile layout with native bottom tab bar and zero horizontal overflow.
- **8-Viewport Responsive Overflow Matrix (`32 / 32` PASS):**

| Route | 360px | 375px | 390px | 430px | 768px | 1024px | 1440px | 1920px |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/dashboard` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/vocabulary` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/learn` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| `/ai` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS |

*(All 32 cells reported `scrollWidth <= innerWidth + 1` — `overflow: false`.)*

---

## 4. Accessibility & Quality Checks

- **Accessibility preserved & improved:** Consistent `<h1>` hierarchy via `PageHeader`, `role="progressbar"` with explicit `aria-label` on `ProgressBar`, crisp SVG label contrast halo on `ScoreTrendChart`, dark-mode surface contrast fixed on Word of the Day, AI Tutor spotlight, and flipped flashcards, keyboard shortcuts preserved (`⌘K`, `Space`/`Enter`, `←`/`→`, `Escape`), `prefers-reduced-motion` honored globally.
- **`npm run typecheck`:** **PASS** (`0` errors)
- **`npm run lint`:** **PASS** (`0` errors, `0` warnings)
- **`npm test`:** **PASS** (`21/21`)
- **`npm run test:api`:** **PASS** (`16/16`)
- **`npm run build:api`:** **PASS**
- **`npm run build:web`:** **PASS** (`50` routes, `669 ms` compile)

---

## 5. Remaining Notes

- The live CDP QA logged `RUNTIME_EXCEPTIONS: 1` during rapid automated multi-route navigation (non-fatal aborted navigation event; all pages rendered cleanly with zero broken UI). Verify once in normal interactive browsing after deploying.
- All changes are **local** and have **not** been committed or pushed yet — let me know when you'd like to commit and push them to `origin/main` so Vercel redeploys.
- Screenshots captured for visual verification are stored locally in the session scratch folder (`scratch/ux-polish-qa/`) and are excluded from the repository.

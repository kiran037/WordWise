# WordWise — Complete Vercel Deployment Failure Audit

**Status:** Audit complete — **NO source or configuration files modified** (exact failure reproduced in isolation)  
**Date:** 2026-12-28  
**Audited Commit:** `d18323c` (`main` / `origin/main`)  
**Local Runtime Tested:** Node.js `v24.14.0`, npm `11.9.0`

---

## 1. Executive Summary

Vercel is **NOT** failing because the Next.js frontend imports backend code, nor because `tsconfig.json` fails to exclude `apps/api`.

**The exact fatal cause is a build-script / monorepo-packaging mismatch:**

1. Root [package.json](file:///Users/xeoren/Desktop/WordWise/package.json#L10) defines:
   ```json
   "build": "next build && npm --prefix apps/api run build"
   ```
2. The repository has **no `"workspaces"` field** — `apps/api` is a completely independent npm package with its own [apps/api/package.json](file:///Users/xeoren/Desktop/WordWise/apps/api/package.json) and `apps/api/package-lock.json`.
3. On Vercel, `npm install` / `npm ci` runs **only at the repository root**, installing root `node_modules/` (429 packages) and leaving `apps/api/node_modules/` **absent**.
4. When Vercel executes the default build command (`npm run build`), **`next build` succeeds completely** (50/50 routes, 0 errors), and then **`npm --prefix apps/api run build` runs `tsc -p tsconfig.json`** inside `apps/api/` where `drizzle-orm`, `express`, `cors`, `helmet`, `dotenv`, `postgres`, and all `@types/*` packages are missing — failing with **90 TypeScript errors across 21 backend files**.

---

## 2. Exact Root Causes

### Primary Fatal Cause (Build Script & Packaging Mismatch)
- **File:** [package.json](file:///Users/xeoren/Desktop/WordWise/package.json#L10)
- **Script:** `"build": "next build && npm --prefix apps/api run build"`
- **Effect:** Forces Vercel (whose sole job is deploying the Next.js frontend) to compile the standalone Express API (`apps/api`, intended for Render), even though Vercel does not install `apps/api/node_modules/` and does not run the Express server.

### Secondary Findings (Not Causing the Build Crash, Worth Addressing)
1. **No `vercel.json` and no `"engines"` field** in root `package.json` or `apps/api/package.json` — Vercel relies on dashboard defaults (which invoke `npm run build` rather than `npm run build:web`).
2. **Unused heavy backend dependency in root `package.json`:** `@google/genai@^3.12.0` is still listed in root `dependencies` even though **0 files in `src/` import it** (Gemini was consolidated into `apps/api` in Prompt 16). It is the sole root-install source of both `node-domexception@1.0.0` deprecation and `protobufjs@7.6.6` install-script warnings. *(Note: `scripts/diagnose-connectivity.mjs` and `scripts/test-gemini-live.mjs` still import `@google/genai` directly.)*
3. **Unused privileged file in `src/`:** [src/lib/supabase/admin.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/supabase/admin.ts) references `process.env.SUPABASE_SECRET_KEY`, but **0 files in `src/` import it** (protected by `import "server-only"`, so it cannot leak to client bundles, but worth documenting).
4. **Runtime backend URL fallback on Vercel:** [src/lib/api/backend-client.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/api/backend-client.ts#L19) falls back to `http://localhost:4000` if neither `API_BASE_URL` nor `NEXT_PUBLIC_API_URL` is configured in Vercel. That will not fail `next build`, but live AI and health checks will fail at runtime until the deployed Render backend URL is set.

---

## 3. Clean Vercel Reproduction (Exact Logs)

A clean export of committed `HEAD` (`git archive --format=tar HEAD`) was unpacked to `/tmp/wordwise-vercel-repro` (zero `.env` files, zero `apps/api/node_modules/`, zero pre-built `apps/api/dist/`), then installed and verified identically to Vercel. Temporary directory was deleted after verification.

### Command Results Matrix

| Command | Context | Result | Notes |
| --- | --- | --- | --- |
| `npm ci` | Clean `/tmp` root | **PASS** (`429` packages in `3s`) | Emits `node-domexception@1.0.0` & `eslint@9.39.5` warnings only |
| `next build` (step 1 of `npm run build`) | Clean `/tmp` root (no `.env`) | **PASS** | `Compiled successfully in 1061ms`, `Finished TypeScript in 2.2s`, `50` routes (`10/10` static pages) |
| `npm --prefix apps/api run build` (step 2 of `npm run build`) | Clean `/tmp` root (no `apps/api/node_modules`) | **FAIL (Exit 2)** | **`90` errors in `21` files** (`TS2307` + `TS7006`) |
| `tsc --noEmit -p tsconfig.json` | Clean `/tmp` root | **PASS** | `0` errors (`apps/api` already excluded) |
| `npm run lint` | Clean `/tmp` root | **PASS** | `0` errors, `0` warnings |
| `npm test` | Clean `/tmp` root | **PASS** | `21/21` unit tests |
| `npm --prefix apps/api run typecheck` | Local workspace (with `apps/api/node_modules`) | **PASS** | `0` errors |
| `npm --prefix apps/api run build` | Local workspace (with `apps/api/node_modules`) | **PASS** | Compiled cleanly |

### Reproduced Fatal Error Excerpt (Redacted, Zero Secrets)

```text
> wordwise@2.0.0-alpha.1 build
> next build && npm --prefix apps/api run build

▲ Next.js 16.5.3 (Turbopack)
✓ Compiled successfully in 1061ms
  Finished TypeScript in 2.2s
✓ Generating static pages using 9 workers (10/10) in 133ms

> @wordwise/api@2.0.0-alpha.1 build
> tsc -p tsconfig.json

src/app.ts:2:18 - error TS2307: Cannot find module 'cors' or its corresponding type declarations.
src/app.ts:3:21 - error TS2307: Cannot find module 'express' or its corresponding type declarations.
src/app.ts:4:20 - error TS2307: Cannot find module 'helmet' or its corresponding type declarations.
src/app.ts:24:12 - error TS7006: Parameter 'req' implicitly has an 'any' type.
src/app.ts:24:17 - error TS7006: Parameter 'res' implicitly has an 'any' type.
src/app.ts:24:22 - error TS7006: Parameter 'next' implicitly has an 'any' type.
src/config/env.ts:1:20 - error TS2307: Cannot find module 'dotenv' or its corresponding type declarations.
src/db/client.ts:1:50 - error TS2307: Cannot find module 'drizzle-orm/postgres-js' or its corresponding type declarations.
src/db/client.ts:2:22 - error TS2307: Cannot find module 'postgres' or its corresponding type declarations.
src/db/queries.ts:1:52 - error TS2307: Cannot find module 'drizzle-orm' or its corresponding type declarations.
src/db/schema/vocabulary.ts:28:4 - error TS7006: Parameter 't' implicitly has an 'any' type.
src/routes/ai.ts:1:24 - error TS2307: Cannot find module 'express' or its corresponding type declarations.
src/routes/ai.ts:233:39 - error TS7006: Parameter 'req' implicitly has an 'any' type.
src/routes/ai.ts:233:44 - error TS7006: Parameter 'res' implicitly has an 'any' type.
...
Found 90 errors in 21 files.
```

Error counts by file: `src/db/relations.ts` (24), `src/app.ts` (11), `src/db/schema/ai.ts` (11), `src/db/schema/vocabulary.ts` (6), `src/db/schema/quizzes.ts` (5), `src/db/queries.ts` (4), `src/db/schema/auth-rbac.ts` (4), `src/db/schema/platform.ts` (4), `src/routes/ai.ts` (3), `src/routes/auth.ts` (3), `src/routes/health.ts` (3), `src/db/client.ts` (2), `src/routes/student.ts` (2), plus 1 each in `src/config/env.ts`, `src/db/types.ts`, `src/lib/errors.ts`, `src/lib/rate-limit.ts`, `src/middleware/auth.ts`, `src/routes/admin.ts`, `src/routes/quiz.ts`, and `src/routes/super-admin.ts`.

---

## 4. Architecture & Configuration Verification

| Item | Current State | Assessment |
| --- | --- | --- |
| Root Directory for Vercel | `.` (repository root — Next.js app lives in root `src/`, `next.config.ts`, `public/`) | **CORRECT** |
| `"workspaces"` field in root `package.json` | Not present | Separate standalone packages (root + `apps/api`) |
| Root `tsconfig.json` `exclude` | `["node_modules", "js", "css", "assets", "supabase/functions", "tests", "apps/api"]` | **CORRECT** — frontend TS never includes `apps/api` |
| Root `eslint.config.mjs` ignores | Ignores `apps/api/dist/**`, `apps/api/drizzle/**`, legacy v1 dirs | **CORRECT** |
| Cross-imports `src/` → `apps/api` | **0** code imports (only comments/UI text) | **CLEAN** |
| Cross-imports `apps/api` → `src/` | **0** imports | **CLEAN** |
| `next.config.ts` | Clean headers + Supabase avatar `remotePatterns` | **CORRECT** — no backend dependency |
| `.npmrc` / `vercel.json` / `render.yaml` | None exist in repository | Vercel falls back to default `npm run build` |
| Root lockfile (`package-lock.json`) | In sync with root `package.json` (`npm ci` passes cleanly) | **CLEAN** |
| API lockfile (`apps/api/package-lock.json`) | Separate lockfile for Render deployment | **CLEAN** |
| Frontend depends on backend build artifacts (`apps/api/dist`)? | **No** (HTTP only via `backend-client.ts`) | **CLEAN** |

---

## 5. Why Local Development Works But Vercel Fails

- **Locally:** `apps/api/node_modules/` already exists on disk (from running `npm install` inside `apps/api/`), so `npm run build` (`next build && npm --prefix apps/api run build`) succeeds.
- **On Vercel:** Fresh ephemeral container clones the repo and runs `npm install` / `npm ci` **only at root**. Because there is no npm `"workspaces"` configuration and `apps/api/` is an independent package, `apps/api/node_modules/` does not exist when `npm --prefix apps/api run build` executes.

**Classification:** **Build-script & deployment-configuration mismatch** (not a frontend TypeScript issue, not a `tsconfig.json` issue, not a `src/` cross-import issue, and not a broken lockfile).

---

## 6. Environment Variable Audit (No Secrets Printed)

### Frontend (`src/`) References
| Variable | File | Build-Time Critical? | Scope / Risk |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts#L7) | No (`next build` passes without it), **required for runtime** | Public (safe) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts#L8) | No, **required for runtime** | Public (safe) |
| `NEXT_PUBLIC_SITE_URL` | [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts#L9) | Defaults to `http://localhost:3000` | Public — set to Vercel domain in prod |
| `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` | [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts#L10) | Optional (`"true"` enables button) | Public (safe) |
| `API_BASE_URL` | [backend-client.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/api/backend-client.ts#L19), [health/route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/health/route.ts#L11) | No, **required for runtime AI/health** | Server-only (preferred for Render URL) |
| `NEXT_PUBLIC_API_URL` | [backend-client.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/api/backend-client.ts#L19), [health/route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/health/route.ts#L11) | Fallback if `API_BASE_URL` unset | Public (safe URL only) |
| `SUPABASE_SECRET_KEY` | [src/lib/supabase/admin.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/supabase/admin.ts#L16) | Unused (0 imports in `src/`) | Server-only (`import "server-only"`) — do **not** put in Vercel unless needed |

### Backend (`apps/api/`) References (Render Only — Never Put in Vercel)
`DATABASE_URL`, `DB_POOL_MAX`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `BOOTSTRAP_SUPER_ADMIN_EMAIL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FAST`, `GEMINI_MODEL_STRUCTURED`, `GEMINI_MODEL_TUTOR`, `GEMINI_TIMEOUT_MS`, `GEMINI_INPUT_PRICE_PER_1M`, `GEMINI_OUTPUT_PRICE_PER_1M`, `API_PORT` / `PORT`, `API_BASE_URL`, `CORS_ALLOWED_ORIGINS`, `STRICT_ENV_CHECK`, `NODE_ENV`.

**Boundary Verification:** Zero server-only secrets (`GEMINI_API_KEY`, `DATABASE_URL`, `SUPABASE_SECRET_KEY`) are imported into any Client Component or `NEXT_PUBLIC_*` variable.

---

## 7. npm Warnings Audit (Non-Fatal!)

| Warning | Source | Causes Vercel Failure? |
| --- | --- | --- |
| Unknown env config `cache-dir` | Vercel build runner environment config (repo has **no `.npmrc`**) | **NO** — harmless env warning from newer npm + Vercel runner |
| `npm warn deprecated node-domexception@1.0.0` | `@google/genai@3.12.0 → google-auth-library@10.9.1 → gaxios@7.3.1 → node-fetch@3.3.2 → fetch-blob@3.2.0` | **NO** — transitive deprecation warning |
| `npm warn deprecated eslint@9.39.5` | Root `devDependencies` (`eslint@^9.39.5` + `eslint-config-next@16.5.3`) | **NO** — dev-only lint deprecation warning |
| `protobufjs@7.6.6` install script awaiting approval | Transitive dependency of `@google/genai@3.12.0` | **NO** — npm/pnpm lifecycle script approval prompt; does not break `next build` |

---

## 8. Recommended Fixes (Ranked by Priority)

1. **[P0 — Fixes Vercel immediately, zero code risk] Configure Vercel Build Command to `npm run build:web`:**  
   - In Vercel Project Settings → Build & Deployment, set **Build Command** to `npm run build:web` (runs `next build` only).
   - Optionally add a minimal root `vercel.json` specifying `{ "buildCommand": "npm run build:web" }` so the setting is version-controlled.
   - *Alternative:* Change root `package.json` `"build"` to `"next build"` and keep `"build:all": "next build && npm --prefix apps/api run build"` if you ever want full-stack builds locally.
2. **[P1 — Required for live runtime on Vercel] Configure Vercel & Render environment variables:**  
   - Vercel: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `API_BASE_URL` (Render backend HTTPS URL), `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH`.
   - Render (`apps/api`): Set Root Directory to `apps/api`, Build Command `npm ci && npm run build`, Start Command `npm start`, and configure `CORS_ALLOWED_ORIGINS` to include the deployed Vercel URL.
3. **[P2 — Hygiene & faster installs] Add explicit Node version (`"engines": { "node": ">=22" }`)** to both `package.json` files (or pin `22.x` in Vercel Project Settings).
4. **[P3 — Optional cleanup] Remove unused `@google/genai` from root `package.json`?**  
   - Check first: `scripts/diagnose-connectivity.mjs` and `scripts/test-gemini-live.mjs` still import `@google/genai` from root `node_modules/`. Either update those 2 scripts to import from `apps/api` or leave `@google/genai` in root `devDependencies`. Removing it from `dependencies` would eliminate `node-domexception@1.0.0` and `protobufjs@7.6.6` warnings from Vercel installs!

---

## 9. Exact Vercel Dashboard Settings Required

| Setting | Value |
| --- | --- |
| **Framework Preset** | `Next.js` |
| **Root Directory** | `.` (empty / repository root) |
| **Install Command** | `npm ci` (or default `npm install`) |
| **Build Command** | **`npm run build:web`** |
| **Output Directory** | `.next` (default) |
| **Node.js Version** | `22.x` (or `24.x`, matching local `v24.14.0`) |

---

## 10. Remaining Blockers & Local Repo Notes

- **Build blocker:** Resolved as soon as Vercel runs `npm run build:web` instead of `npm run build`.
- **Runtime blocker:** Live AI features on Vercel require the Render `apps/api` URL in `API_BASE_URL` and matching Vercel domain in Render's `CORS_ALLOWED_ORIGINS`.
- **Local Supabase redirect URLs:** Remember to add the deployed Vercel domain (`https://<your-app>.vercel.app/auth/callback`) to Supabase Authentication → URL Configuration.
- **Existing local git status (untouched during audit):** `D WordWise_Project_Presentation.pptx` and `?? docs/PROMPT18_GITHUB_PUSH_REPORT.md`.

---

## Final Verdict

**We have 100% reproduced evidence to safely implement the fix.**  
The **sole cause** of the Vercel build failure is root `package.json`'s `"build": "next build && npm --prefix apps/api run build"` invoking `tsc -p tsconfig.json` inside standalone `apps/api/` where Vercel never installs `node_modules`. Switching Vercel's Build Command to `npm run build:web` (and/or versioning `vercel.json` + decoupling root `"build"`) fixes the deployment cleanly with **zero changes to TypeScript strictness, backend code, database migrations, RLS, auth, RBAC, or Gemini integration**.

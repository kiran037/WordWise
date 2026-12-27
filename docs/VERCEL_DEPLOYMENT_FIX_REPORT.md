# WordWise — Vercel Deployment Fix Report

**Status:** PASS (Minimal fix implemented, verified cleanly across frontend & backend lockfiles, committed and pushed to `origin/main`; live Vercel redeploy & runtime env setup still need manual verification in the dashboard)  
**Date:** 2026-12-28

---

## 1. Root Cause

Root [package.json](file:///Users/xeoren/Desktop/WordWise/package.json#L10) previously defined:

```json
"build": "next build && npm --prefix apps/api run build"
```

Because `apps/api` is a separate npm package with its own `apps/api/package-lock.json` (and no `"workspaces"` field), Vercel installs **only** root `node_modules/`. After `next build` succeeded, `npm --prefix apps/api run build` failed with **90 TypeScript errors across 21 backend files** (`TS2307` missing `drizzle-orm`, `express`, `cors`, `helmet`, `dotenv`, `postgres`, and cascading `TS7006`). Full forensic details: [VERCEL_DEPLOYMENT_FAILURE_AUDIT.md](file:///Users/xeoren/Desktop/WordWise/docs/VERCEL_DEPLOYMENT_FAILURE_AUDIT.md).

---

## 2. Files Modified / Added

| File | Change |
| --- | --- |
| [package.json](file:///Users/xeoren/Desktop/WordWise/package.json#L10-L13) | Decoupled `"build"` to `"next build"`, kept `"build:web": "next build"` and `"build:api": "npm --prefix apps/api run build"`, and added `"build:all": "next build && npm --prefix apps/api run build"` for local full-stack builds. |
| [vercel.json](file:///Users/xeoren/Desktop/WordWise/vercel.json) | Added minimal reproducible Vercel configuration (`framework: "nextjs"`, `installCommand: "npm ci"`, `buildCommand: "npm run build:web"`, `outputDirectory: ".next"`). |
| [VERCEL_DEPLOYMENT_FAILURE_AUDIT.md](file:///Users/xeoren/Desktop/WordWise/docs/VERCEL_DEPLOYMENT_FAILURE_AUDIT.md) | Committed forensic audit report. |

**Unchanged:** Monorepo structure, both lockfiles, `tsconfig.json`, `apps/api/tsconfig.json`, ESLint rules, TypeScript strictness, database migrations, RLS policies, auth, RBAC, and Gemini integration.

---

## 3. Clean Verification Results

Executed inside an isolated copy of committed `HEAD` + updated `package.json` and `vercel.json` (`/tmp/wordwise-vercel-verify`, zero `.env` files, zero pre-existing `node_modules/`, removed after completion):

| # | Command | Result | Details |
| --- | --- | --- | --- |
| 1 | `npm ci` (root) | **PASS** | `429` packages in `3s`, `0 vulnerabilities` (only non-fatal `node-domexception@1.0.0` & `eslint@9.39.5` warnings) |
| 2 | `npm run build:web` | **PASS** | `Compiled successfully in 4.4s`, TS `2.1s`, `50` routes (`10/10` static) |
| 3 | `npm run build` | **PASS** | Runs `next build` only (`50` routes, no `apps/api` build triggered) |
| 4 | `npx tsc --noEmit` | **PASS** | `0` errors |
| 5 | `npm run lint` | **PASS** | `0` errors, `0` warnings |
| 6 | `npm test` | **PASS** | `21/21` unit tests passed |
| 7 | `npm ci --prefix apps/api` | **PASS** | `172` packages installed from `apps/api/package-lock.json` |
| 8 | `npm --prefix apps/api run typecheck` | **PASS** | `0` errors |
| 9 | `npm --prefix apps/api run build` | **PASS** | Compiled cleanly to `apps/api/dist/` |

---

## 4. Git Safety Audit & GitHub Push Verification

- **Repository:** `https://github.com/kiran037/WordWise`
- **Branch:** `main` (tracking `origin/main`, `0 0` divergence before commit)
- **Staged files ONLY:** `package.json`, `vercel.json`, `docs/VERCEL_DEPLOYMENT_FAILURE_AUDIT.md` (no `.env*`, no secrets, no build outputs, and left unrelated local changes `D WordWise_Project_Presentation.pptx` & `?? docs/PROMPT18_GITHUB_PUSH_REPORT.md` unstaged)
- **Commit Hash:** `02d7d6068facc032fe96233bf5143654be0dc7d7` (`02d7d60`)
- **Commit Message:** `fix: separate Vercel frontend build from API build`
- **Push Result:** **PASS** (`d18323c..02d7d60  main -> main`, no force push)
- **Remote Check (`git ls-remote origin`):** Both `HEAD` and `refs/heads/main` match `02d7d6068facc032fe96233bf5143654be0dc7d7`

---

## 5. Manual Vercel & Render Configuration Steps

### Vercel Project Settings (`Settings → Build & Deployment`)
- **Framework Preset:** `Next.js`
- **Root Directory:** `.` (empty / repository root)
- **Install Command:** `npm ci` *(matches `vercel.json`)*
- **Build Command:** `npm run build:web` *(matches `vercel.json`)*
- **Output Directory:** `.next` *(matches `vercel.json`)*
- **Node.js Version:** `22.x` (recommended LTS) or `24.x`

### Vercel Environment Variables (`Settings → Environment Variables`)
Configure for **Production** (and Preview if desired) — **never** add `GEMINI_API_KEY`, `DATABASE_URL`, or `SUPABASE_SECRET_KEY`:
- `NEXT_PUBLIC_SITE_URL` → Your deployed Vercel URL (`https://<your-app>.vercel.app`)
- `NEXT_PUBLIC_SUPABASE_URL` → Your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` → Your Supabase `sb_publishable_...` key
- `API_BASE_URL` → Your deployed Render backend HTTPS URL (no trailing slash)
- `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` → `false` (or `true` once Google OAuth is enabled in Supabase)

### Render Backend Reminder (`apps/api`)
- **Root Directory:** `apps/api`
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **CORS:** Add your Vercel domain to `CORS_ALLOWED_ORIGINS` on Render.
- **Supabase Auth:** Add `https://<your-app>.vercel.app/auth/callback` to Supabase Authentication → URL Configuration → Redirect URLs.

> **Note:** Local verification proves the repository builds cleanly on Vercel's exact install/build flow, but live deployment success should be confirmed after Vercel finishes deploying commit `02d7d60`. `docs/VERCEL_DEPLOYMENT_FIX_REPORT.md` was written immediately after verifying the push, so it is currently local-only.

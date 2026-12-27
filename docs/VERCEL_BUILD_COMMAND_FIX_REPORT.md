# WordWise — Vercel Build Command Investigation Report

**Status:** GitHub `origin/main` is **already fixed and verified** at commit `02d7d6068facc032fe96233bf5143654be0dc7d7` — **manual Vercel dashboard action required** (no new code commit needed)  
**Date:** 2026-12-28

---

## 1. Why Vercel Still Ran `next build && npm --prefix apps/api run build`

We inspected the live remote repository (`git fetch origin`, `git ls-remote origin`, `git show origin/main:package.json`, `git show origin/main:vercel.json`) and checked for local Vercel links (`.vercel/` and `vercel` CLI).

### Verified Facts
1. **`https://github.com/kiran037/WordWise.git` has only one branch (`refs/heads/main`), pointing to `02d7d6068facc032fe96233bf5143654be0dc7d7`.**
2. **In commit `02d7d60`, BOTH `build` and `build:web` run ONLY `next build`:**
   ```json
   "build": "next build",
   "build:web": "next build",
   "build:api": "npm --prefix apps/api run build",
   "build:all": "next build && npm --prefix apps/api run build",
   ```
   `git grep -n "npm --prefix apps/api run build" 02d7d60 -- package.json vercel.json next.config.ts apps/api/package.json` matches **only** `build:api` and `build:all`.
3. **In commit `02d7d60`, [vercel.json](file:///Users/xeoren/Desktop/WordWise/vercel.json) explicitly instructs Vercel to run `npm run build:web`:**
   ```json
   {
     "$schema": "https://openapi.vercel.sh/vercel.json",
     "framework": "nextjs",
     "installCommand": "npm ci",
     "buildCommand": "npm run build:web",
     "outputDirectory": ".next"
   }
   ```
4. **No `.vercel/` directory or Vercel CLI exists locally**, so dashboard settings cannot be read or modified from this environment.

### Conclusion: **Problem Is in the Vercel Deployment / Dashboard (NOT GitHub)**

Because commit `02d7d60` **cannot** resolve `npm run build` to `next build && npm --prefix apps/api run build`, your failing Vercel deployment ran an **older commit** (`d18323c` or earlier) or a **different repository**:

1. **Most likely — Redeployed old commit SHA:** Clicking **"Redeploy"** on a failed Vercel deployment replays that deployment's original commit (`d18323c`), **not** the newest commit on `main` (`02d7d60`).
2. **Second most likely — Wrong connected GitHub repository:** Read-only check confirmed the older remote `https://github.com/Nilam911/WordWise.git` still exists at a completely different commit (`804c749144875ab3dc74f664f921ba1c40e128f0`). If Vercel is connected to that repository (or another fork) instead of `kiran037/WordWise`, it will never receive `02d7d60`.
3. **Secondary — Dashboard Build Command override:** Even if the dashboard has `npm run build` overridden, once Vercel deploys commit `02d7d60`, `npm run build` executes only `next build`, and `vercel.json` specifies `npm run build:web`.

---

## 2. Clean Checkout Verification of Exact Commit `02d7d60`

Exported `git archive --format=tar 02d7d60` into `/tmp/wordwise-verify-02d7d60` (no `.env`, no `apps/api/node_modules/`), installed dependencies cleanly, and tested both scripts:

| Check | Result | Output Evidence |
| --- | --- | --- |
| `npm ci` (root) | **PASS** | `429` packages in `3s`, `0 vulnerabilities` |
| `npm run build:web` | **PASS** | `BUILD_WEB_EXIT=0`, `NO_API_BUILD_IN_BUILD_WEB` |
| `npm run build` | **PASS** | `BUILD_EXIT=0`, `NO_API_BUILD_IN_BUILD` |
| Cleanup `/tmp/wordwise-verify-02d7d60` | **PASS** | `CLEANUP_OK` |

---

## 3. Changes Made

- **No new commit was made** because `origin/main` at `02d7d6068facc032fe96233bf5143654be0dc7d7` already contains the clean, verified fix (`package.json` + `vercel.json`). Creating an empty commit would not resolve a stale-deployment or wrong-repository link in Vercel.
- Only this diagnostic report (`docs/VERCEL_BUILD_COMMAND_FIX_REPORT.md`) was written locally.

---

## 4. Exact Manual Vercel Dashboard Steps Required

1. **Verify the connected Git repository:**  
   Go to **Project → Settings → Git** and confirm **Connected Git Repository** is **`kiran037/WordWise`** and **Production Branch** is **`main`**.  
   *(If it points to `Nilam911/WordWise` or another repo, disconnect and reconnect to `kiran037/WordWise`.)*
2. **Verify Build & Deployment Settings:**  
   Go to **Project → Settings → Build and Deployment → Build Settings** and ensure:
   - **Framework Preset:** `Next.js`
   - **Root Directory:** `.` (empty / repository root)
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build:web` *(clear any stale override, or set explicitly to `npm run build:web`)*
   - **Output Directory:** `.next`
   - **Node.js Version:** `22.x` (or `24.x`)
3. **Trigger a fresh deployment of commit `02d7d60` (do NOT click Redeploy on `d18323c`):**  
   Go to **Deployments → Create Deployment** (or the three-dot menu → deploy from branch `main` / commit `02d7d60`) and confirm in the build log:
   - Source commit shows **`02d7d60`** (`fix: separate Vercel frontend build from API build`).
   - Build step executes **`npm run build:web`** (or `next build`) with **no** `npm --prefix apps/api run build` line.
4. **Confirm runtime environment variables** (Production):  
   `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `API_BASE_URL` (your deployed Render backend URL), `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH`. *(Never add `GEMINI_API_KEY`, `DATABASE_URL`, or `SUPABASE_SECRET_KEY`.)*

> **Note:** Live Vercel deployment success is **not** claimed here because we do not have Vercel dashboard access; confirm that the next deployment log shows commit **`02d7d60`** and passes cleanly.

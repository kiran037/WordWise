# WordWise — Prompt 16 Gemini AI Integration Fix Report

## 1. Exact Root Cause
- **Displayed error:** `"Gemini AI is not configured yet. Add GEMINI_API_KEY to .env.local on the server to enable live AI features."`
- **Root cause:** Next.js Server Actions (`src/app/actions/ai.ts`) previously imported a duplicate `GoogleGenAI` client inside [src/lib/ai/gemini.ts](../src/lib/ai/gemini.ts) that read `process.env.GEMINI_API_KEY` from **Next.js's environment (root `.env.local`)**, while `GEMINI_API_KEY` is intentionally stored **exclusively inside `apps/api/.env`** (public-only `.env.local`).
- As a result, `apps/api` reported `geminiConfigured: true` while Next.js `/ai`, `/admin/ai`, and all Server Actions reported Gemini as unconfigured.

## 2. Single-Source-of-Truth Architecture (Implemented)
```text
Browser UI
  → Next.js Server Action (`src/app/actions/ai.ts`)
    → Thin Proxy (`src/lib/ai/gemini.ts` + `src/lib/api/backend-client.ts`, forwards Bearer JWT)
      → Standalone Express Backend (`apps/api`: POST /api/v1/ai/generate-text | /generate-json)
        → Official `@google/genai` SDK (`GEMINI_API_KEY` from `apps/api/.env`)
          → Google Gemini (`gemini-3.8-flash`)
        → Usage logging (`ai_usage_logs`) & `ai_feature_config` rate limits
    → Strict Zod validation (`src/lib/ai/schemas.ts`)
  → React UI
```
- **Zero duplicate secrets:** `GEMINI_API_KEY` remains strictly inside `apps/api/.env`.
- **Zero `process.env.GEMINI_*` reads inside Next.js `src/`** (verified via grep: `CLEAN`).
- **Zero Gemini vars inside root `.env.local`** (verified: `0` lines).
- **Zero Gemini keys or model config in `.next/static/` browser bundles** (verified: `CLEAN`).

## 3. Files Changed
- [apps/api/src/routes/health.ts](../apps/api/src/routes/health.ts) — added safe non-secret `geminiModel` to `GET /api/v1/health`.
- [apps/api/src/lib/gemini.ts](../apps/api/src/lib/gemini.ts) — added `isRateLimitError()` so upstream `429` / `RESOURCE_EXHAUSTED` returns **`429 RATE_LIMITED`** (never retried blindly and never misreported as unconfigured); added `generateAiRawJson()` for structured gateway calls.
- [apps/api/src/routes/ai.ts](../apps/api/src/routes/ai.ts) — added authenticated, rate-limited gateway endpoints `POST /api/v1/ai/generate-text` and `POST /api/v1/ai/generate-json`.
- [src/lib/ai/gemini.ts](../src/lib/ai/gemini.ts) — replaced duplicate `GoogleGenAI` SDK code with thin server-only proxy calls to `apps/api` + `getGeminiBackendStatus()` querying `GET /api/v1/health` (distinguishes `available`, `unconfigured`, `unavailable`, `RATE_LIMITED`, `FEATURE_DISABLED`, `INPUT_TOO_LARGE`, `TIMEOUT`, `INVALID_OUTPUT`, and `UNAUTHENTICATED`).
- [src/app/(student)/ai/page.tsx](../src/app/(student)/ai/page.tsx) — replaced direct env check with `await getGeminiBackendStatus()`; shows **Gemini Ready · gemini-3.8-flash**, **Backend API Offline**, or **Gemini Not Configured** (referencing `apps/api/.env`, never `.env.local`).
- [src/app/admin/ai/page.tsx](../src/app/admin/ai/page.tsx) — switched to `await getGeminiBackendStatus()` and removed unused `isConfigured` variable.
- [apps/api/tests/api.test.ts](../apps/api/tests/api.test.ts) — added `geminiModel` type check and `401 UNAUTHENTICATED` guards for both new gateway endpoints.

## 4. Verification Results
| Check | Result | Evidence |
| --- | --- | --- |
| Zero `process.env.GEMINI_*` in `src/` | **PASS** | `CLEAN: zero process.env.GEMINI_* reads in Next.js src/` |
| Zero `GEMINI*` in root `.env.local` | **PASS** | `0` lines |
| Zero secrets in `.next/static/` | **PASS** | `CLEAN: zero Gemini keys or model config in .next/static` |
| Live `GET /api/v1/health` | **PASS** | `200 OK` — `{"supabaseConfigured":true,"supabaseAdminConfigured":true,"drizzleConfigured":true,"geminiConfigured":true,"geminiModel":"gemini-3.8-flash"}` |
| `POST /api/v1/ai/generate-text` (no JWT) | **PASS** | `401 UNAUTHENTICATED` |
| `POST /api/v1/ai/generate-json` (no JWT) | **PASS** | `401 UNAUTHENTICATED` |
| `npm run typecheck` | **PASS** | `0` errors (Next.js + `apps/api`) |
| `npm run lint` | **PASS** | `0` errors, `0` warnings |
| `npm test` | **PASS** | `10/10` unit tests |
| `npm run test:api` | **PASS** | `12/12` API + Drizzle tests |
| `npm run build` | **PASS** | `49` Next.js routes + `apps/api` `tsc` clean |
| Prior live Gemini API suite (Prompt 6, `gemini-3.8-flash`) | **PASS** | `9/9` live calls passed (respecting Free Tier `5 req/min`) |

## 5. Remaining Limitations & How to Run
- **Always keep both servers running** in local dev so Next.js Server Actions reach `http://localhost:4000`:
  ```bash
  npm run dev:api   # http://localhost:4000 (holds GEMINI_API_KEY in apps/api/.env)
  npm run dev:web   # http://localhost:3000 (no secrets in .env.local)
  ```
- **Google Free Tier quota:** `gemini-3.8-flash` on the current key is capped at **`5 requests/minute`**; bursts return a clean `429 RATE_LIMITED` message rather than `"not configured"`.
- **Authenticated browser click-through** on `/ai/tutor` and `/ai/writing` requires signing in locally with your account (both servers running) — no credentials were requested or stored in chat.

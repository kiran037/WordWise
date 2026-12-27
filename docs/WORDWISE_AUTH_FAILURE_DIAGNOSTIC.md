# WordWise — Auth Failure Diagnostic & Hardening Report

**Status:** Code fixes, safe diagnostics, and local/live-Supabase auth verification **COMPLETE** (`6/6` token scenarios passing). **Production Render/Vercel live request verification pending** (deploy this commit and inspect the new `[WordWise Auth]` logs if production still rejects tokens — we do not have access to your Vercel/Render dashboards or production URLs).  
**Date:** 2026-12-28

---

## 1. Exact Function & Layer Generating `"Invalid or expired session token."`

The **only** line in the entire repository that produces `"Invalid or expired session token."` is:

- **[apps/api/src/middleware/auth.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/middleware/auth.ts)**: `requireAuth()` → `sb.auth.getUser(token)` → `if (authErr || !user) throw new ApiError(401, "UNAUTHENTICATED", "Invalid or expired session token.");`

The message reached the AI Tutor UI verbatim through [src/app/api/ai/tutor/stream/route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/ai/tutor/stream/route.ts), which passed the Express `401` JSON body directly to the browser.

---

## 2. Root Causes Identified

### A. Blind Error Swallowing in Express `requireAuth` (Hiding Render/Vercel Env Mismatches)
Previously, `requireAuth` collapsed **every** `sb.auth.getUser(token)` failure into `"Invalid or expired session token."` with zero logging — masking:
- `PROJECT_MISMATCH` (frontend Vercel JWT `iss` host ≠ backend Render `SUPABASE_URL` host)
- `SUPABASE_API_KEY_INVALID` (`401 Invalid API key` when Render's `SUPABASE_PUBLISHABLE_KEY` is wrong, malformed, quoted, or from a different project)
- `TOKEN_EXPIRED` (expired JWT)
- `TOKEN_INVALID` (`403 bad_jwt` / bad signature / revoked session)
- `AUTH_UPSTREAM_ERROR` (Supabase 5xx / network failure)

> **Why logging out and logging back in didn't fix production:** A fresh login issues a valid 1-hour JWT from the **frontend's** Supabase project. If **Render's** `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` differs from Vercel's (or is malformed/quoted), `sb.auth.getUser(token)` rejects *every* token forever — and previously disguised the mismatch as `"Invalid or expired session token."`

### B. Unrefreshed `getSession()` Token Forwarding in Next.js
Both [src/lib/api/backend-client.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/api/backend-client.ts) and [src/app/api/ai/tutor/stream/route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/ai/tutor/stream/route.ts) previously read `supabase.auth.getSession()` and forwarded `session.access_token` **without**:
- Checking JWT expiration or refreshing tokens near expiry (`< 60s`).
- Failing fast when no access token exists.
- Retrying once with `refreshSession()` on `401 UNAUTHENTICATED`.

### C. Trailing Slash / Surrounding Quote Vulnerability in Env Loaders
Both [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts) and [apps/api/src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/config/env.ts) now defensively strip accidental surrounding quotes and trailing slashes from `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL` and keys.

---

## 3. Local Env Parity & Supabase Verification

Verified safely without printing any secret values:
- `WEB NEXT_PUBLIC_SUPABASE_URL` host = `irbhkqwejiukkavbnaje.supabase.co`
- `API SUPABASE_URL` host = `irbhkqwejiukkavbnaje.supabase.co` (**MATCH: `true`**)
- `WEB NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` & `API SUPABASE_PUBLISHABLE_KEY` SHA-256 fingerprint match (**MATCH: `true`**, `sb_publishable_...`, len `46`)
- `API SUPABASE_SECRET_KEY` prefix: `sb_secret_...`, len `41`
- Live `sb.auth.getUser(token)` with real Supabase user JWT → **`200 OK`** (`user: true`, active profile, roles loaded)
- Live test with intentionally wrong publishable key → **`401 Invalid API key`** (previously disguised as `"Invalid or expired session token."`!)

---

## 4. Files Changed

| File | Change |
| --- | --- |
| [src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/src/config/env.ts) | Defensive quote/whitespace/trailing-slash normalization for Supabase env vars. |
| [src/lib/supabase/server-token.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/supabase/server-token.ts) | **New:** Shared `getVerifiedServerAccessToken()` + safe `inspectJwtMetadata()` (`exp`, `iss` host only — never logs tokens/PII). Proactively refreshes missing, expired, or expiring (`< 60s`) tokens. |
| [src/lib/api/backend-client.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/api/backend-client.ts) | Uses `getVerifiedServerAccessToken()`, fails fast on missing session, retries **once** with `forceRefresh: true` on `401 UNAUTHENTICATED`, logs safe boundary status. |
| [src/app/api/ai/tutor/stream/route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/ai/tutor/stream/route.ts) | Uses `getVerifiedServerAccessToken()`, retries **once** with `forceRefresh: true` on `401 UNAUTHENTICATED` (never retries config mismatches), logs safe boundary status. |
| [src/lib/ai/gemini.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/gemini.ts) | Maps `AUTH_CONFIG_MISMATCH` and `AUTH_SERVICE_UNAVAILABLE` clearly instead of generic/Gemini errors. |
| [apps/api/src/config/env.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/config/env.ts) | Defensive quote/whitespace/trailing-slash normalization for backend Supabase/Gemini env vars. |
| [apps/api/src/middleware/auth.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/middleware/auth.ts) | Safely inspects JWT `exp` & `iss` host; detects `PROJECT_MISMATCH`, `SUPABASE_API_KEY_INVALID`, `TOKEN_EXPIRED`, `TOKEN_INVALID`, `AUTH_UPSTREAM_ERROR`, `MISSING_HEADER`, `MALFORMED_TOKEN`; logs safe structured `[WordWise Auth]` lines (zero secrets). |

No authentication bypasses, no disabled middleware, no weakened RBAC, no hardcoded tokens, and no changes to DB migrations or RLS.

---

## 5. Verification Results

### Live Built Express Middleware Test (Port `4098`, Real Supabase Project)

| Case | HTTP Status | Error Code | Logged `category` |
| --- | --- | --- | --- |
| Missing `Authorization` header | `401` | `UNAUTHENTICATED` | `MISSING_HEADER` |
| Malformed token (`Bearer short`) | `401` | `UNAUTHENTICATED` | `MALFORMED_TOKEN` |
| Cross-project `iss` mismatch JWT | `401` | `AUTH_CONFIG_MISMATCH` | `PROJECT_MISMATCH` |
| Expired JWT | `401` | `UNAUTHENTICATED` | `TOKEN_EXPIRED` |
| Invalid signature JWT | `401` | `UNAUTHENTICATED` | `TOKEN_INVALID` |
| **Valid real Supabase user JWT** | **`200`** | — | **`OK`** (active profile + roles + perms) |

*(Temporary verification session revoked immediately via `/auth/v1/logout?scope=local`.)*

### Build, Typecheck, Lint & Automated Tests

| Check | Result |
| --- | --- |
| `npm run typecheck` (Next.js + `apps/api`) | **PASS** (`0` errors) |
| `npm run lint` | **PASS** (`0` errors, `0` warnings) |
| `npm test` | **PASS** (`21/21`) |
| `npm run test:api` | **PASS** (`16/16`) |
| `npm run build:web` | **PASS** (`50` routes) |
| `npm run build:api` | **PASS** (compiled cleanly) |

---

## 6. Production Verification Steps (Required on Vercel + Render)

Because we do not have access to your Vercel or Render dashboards, **production resolution is NOT yet claimed** until you redeploy both services and verify one real AI Tutor request:

1. **Confirm both Vercel and Render deploy the latest `main` commit** (see commit SHA in final message).
2. **Compare Vercel vs. Render environment variables (same Supabase project):**
   - Vercel `NEXT_PUBLIC_SUPABASE_URL` === Render `SUPABASE_URL` (`https://irbhkqwejiukkavbnaje.supabase.co`, no trailing slash or quotes)
   - Vercel `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` === Render `SUPABASE_PUBLISHABLE_KEY` (exact same `sb_publishable_...` key, no quotes/newlines)
   - Vercel `API_BASE_URL` === your deployed Render HTTPS URL (no trailing slash)
   - Render `CORS_ALLOWED_ORIGINS` includes your deployed Vercel URL
3. **Send one AI Tutor message while logged into production** and check the logs:
   - If it succeeds → `category=OK` and real streamed reply appears.
   - If it still fails → copy the `[WordWise Auth]` line from Render logs (it contains **zero secrets** — only `category`, `issuerHost`, `configuredHost`, `verifyStatus`, `tokenExpired`).

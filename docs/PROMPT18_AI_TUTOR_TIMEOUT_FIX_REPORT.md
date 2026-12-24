# PROMPT 18 — AI Tutor Request Timeout Fix Report

**Status:** PASS (Code, build, unit/API tests, smoke test & live latency diagnosis verified; authenticated browser click-through requires restarting dev servers & signing in locally)  
**Project:** WordWise (`/Users/xeoren/Desktop/WordWise`)  
**Date:** 2026-12-25

---

## 1. Root Cause Analysis

Tracing the full request path:

`Browser (AiChatClient) → Next.js Server Action (sendTutorMessageAction) → callBackendApi → Express (apps/api /api/v1/ai/generate-text) → @google/genai → Gemini (gemini-3.8-flash)`

Three concrete issues caused the intermittent `"The AI request timed out. Please try again."` error despite Gemini working:

1. **Legitimate Free Tier latency exceeds the old 25s/35s limits:**  
   Direct live timing against `gemini-3.8-flash` (`serviceTier: "standard"`, `promptTokenCount: 18`, `candidatesTokenCount: 225`, `chars: 807`, `0` thinking tokens used) measured **`53,513 ms` (~53.5s)**. Previous dev logs similarly showed `POST /ai/tutor` at `20.1s` (`17,734ms` action) and `POST /ai/tutor?c=...` at `31.3s` (`30,694ms` action).
2. **Mismatched timeout layers + blind 2× retry loop:**  
   - `apps/api/.env` had `GEMINI_TIMEOUT_MS=25000` (25s).
   - `executeWithTimeoutAndRetry` executed **2 attempts** (`25s × 2 = 50s`), which exceeded the Next.js proxy timeout (`35,000ms`), wasted latency, and burned Free Tier quota (`5 requests/minute` per model on `gemini-3.8-flash`).
   - Next.js aborted at `35s` while Express could still be running its second attempt.
3. **Missing timeout usage logging & inconsistent error mapping:**  
   - In `apps/api/src/lib/gemini.ts`, `if (err instanceof ApiError) throw err;` skipped inserting `status: "timeout"` (`errorCode: "AI_TIMEOUT"`) into `ai_usage_logs`.
   - `generateAiJson()` lacked the same `AI_TIMEOUT`, `RATE_LIMITED`, and `NETWORK_ERROR` handling present in `generateAiText()` and `generateAiRawJson()`.
   - `X-Request-Id` was not forwarded end-to-end from `sendTutorMessageAction` into `apps/api` Gemini timing logs.

---

## 2. Timeout & Retry Configuration (Before vs. After)

| Layer | Before | After | Notes |
| --- | --- | --- | --- |
| `apps/api/.env` (`GEMINI_TIMEOUT_MS`) | `25000` (25s) | **`60000` (60s)** | Accommodates observed Free Tier latency spikes (~53.5s) |
| `apps/api/.env.example` | `25000` | **`60000`** | Kept in sync |
| `apps/api/src/config/env.ts` default / floor | `25000` / min `5000` | **`60000` / min `10000`** | Safe fallback if env var omitted |
| `apps/api/src/lib/gemini.ts` retry strategy | `2` blind attempts (`50s` max) | **1 authoritative attempt** | Eliminates duplicate Gemini calls & 429 quota burn |
| `src/lib/ai/gemini.ts` (`callBackendApi` timeoutMs) | `35_000` (35s) | **`68_000` (68s)** | `8s` headroom above Express `60s` so backend always finishes/reports first |
| Node.js `http.Server.requestTimeout` | Default `300s` | Default `300s` | Already safely above `60s` |

---

## 3. Changes Made

| File | Summary of Changes |
| --- | --- |
| `apps/api/.env` | Updated `GEMINI_TIMEOUT_MS` from `25000` → `60000` (no secrets exposed or changed). |
| `apps/api/.env.example` | Updated default `GEMINI_TIMEOUT_MS=60000`. |
| `apps/api/src/config/env.ts` | Updated `geminiTimeoutMs` default to `60000` and minimum clamp to `10000`. |
| `apps/api/src/lib/gemini.ts` | Replaced `executeWithTimeoutAndRetry` with single-attempt `executeWithTimeout`; added structured `[WordWise Gemini] start/done/fail` logs correlated by `requestId`; expanded `isNetworkError()` (`econnreset`, `econnrefused`, `etimedout`, `socket hang up`, `fetch failed`, `enotfound`); added `AI_TIMEOUT` usage logging and `RATE_LIMITED` / `NETWORK_ERROR` handling consistently across `generateAiText`, `generateAiRawJson`, and `generateAiJson`. |
| `apps/api/src/routes/ai.ts` | Added `getRequestId(res)` helper forwarding `res.locals.requestId` into all 10 AI route handlers (`tutor`, `explain`, `writing`, `smart-quiz`, `sentence-builder`, `sentence-check`, `word-comparison`, `generate-text`, `generate-json`, `word-discovery`). |
| `src/lib/api/backend-client.ts` | Added optional `requestId` parameter forwarding the `X-Request-Id` header to `apps/api`. |
| `src/lib/ai/gemini.ts` | Raised proxy timeout `35_000` → `68_000`ms; added structured `[WordWise Web AI] start/done/fail` timing logs with `requestId`; standardized `AiErrorCode` (`TIMEOUT`, `RATE_LIMITED`, `NETWORK_ERROR`, `BACKEND_UNAVAILABLE`, `INVALID_OUTPUT`, `UNAUTHENTICATED`, `UNKNOWN_ERROR`, plus existing `UNCONFIGURED`, `FEATURE_DISABLED`, `INPUT_TOO_LARGE`). |
| `src/app/actions/student.ts` | Added optional `errorCode?: string` field to `ActionResult<T>`. |
| `src/app/actions/ai.ts` | Updated `formatAiError()` to return `{ error, errorCode }` across all AI actions; added `requestId` generation + `[WordWise Tutor Action] start/done/fail` timing logs (no message content, headers, or secrets logged) in `sendTutorMessageAction`. |
| `src/features/ai/ai-chat-client.tsx` | Added `mountedRef` + `activeReqSeqRef` guard to ignore stale responses after navigation or starting a new chat; hid the Retry button on non-retryable error codes (`UNAUTHENTICATED`, `INPUT_TOO_LARGE`, `FEATURE_DISABLED`, `UNCONFIGURED`, `INVALID_INPUT`). |

---

## 4. Error Code Mapping

| Backend / Transport Condition | `AiServiceError.code` | HTTP Status | Retry Button in Tutor UI |
| --- | --- | --- | --- |
| `BACKEND_TIMEOUT` / `AI_TIMEOUT` | `TIMEOUT` | `504` | Shown |
| `RATE_LIMITED` / `DAILY_LIMIT_EXCEEDED` | `RATE_LIMITED` | `429` | Shown |
| `NETWORK_ERROR` | `NETWORK_ERROR` | `502` | Shown |
| `BACKEND_UNREACHABLE` | `BACKEND_UNAVAILABLE` | `503` | Shown |
| `INVALID_AI_OUTPUT` / Zod mismatch | `INVALID_OUTPUT` | `502` | Shown |
| `UNAUTHENTICATED` | `UNAUTHENTICATED` | `401` | Hidden (sign in required) |
| `GEMINI_UNCONFIGURED` | `UNCONFIGURED` | `503` | Hidden |
| `FEATURE_DISABLED` | `FEATURE_DISABLED` | `403` | Hidden |
| `INPUT_TOO_LARGE` | `INPUT_TOO_LARGE` | `400` | Hidden |
| Any other failure | `UNKNOWN_ERROR` | `502` | Shown |

---

## 5. Structured Timing & Correlation Logs

Every AI Tutor request now emits correlated, secret-free logs sharing the same `X-Request-Id`:

1. `[WordWise Tutor Action] start requestId=<uuid> mode=<mode> level=<level>`
2. `[WordWise Web AI] start requestId=<uuid> feature=<feature>`
3. `[WordWise Gemini] start requestId=<uuid> feature=<feature> model=gemini-3.8-flash timeoutMs=60000`
4. `[WordWise Gemini] done|fail requestId=<uuid> feature=<feature> durationMs=<ms> [code=<code>]`
5. `[WordWise Web AI] done|fail requestId=<uuid> feature=<feature> durationMs=<ms> [code=<code>]`
6. `[WordWise Tutor Action] done|fail requestId=<uuid> durationMs=<ms> ok=true|code=<code>`

No API keys, Authorization headers, passwords, or user message text are logged.

---

## 6. Verification Results

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run typecheck` (Next.js + `apps/api`) | **PASS** | `0` TypeScript errors |
| `npm run lint` | **PASS** | `0` errors, `0` warnings |
| `npm test` | **PASS** | `17/17` unit tests passed |
| `npm run test:api` | **PASS** | `12/12` API + Drizzle tests passed (`X-Request-Id` echo, `401`, `404`, `400 INVALID_JSON`, CORS, health) |
| `npm run build:api` | **PASS** | Compiled cleanly to `apps/api/dist/` |
| `npm run build:web` | **PASS** | Next.js 16.5.3 Turbopack production build succeeded (all 49 routes) |
| Secret isolation check | **PASS** | `apps/api/.env`: `GEMINI_TIMEOUT_MS=60000`, `GEMINI_MODEL=gemini-3.8-flash`, `GEMINI_API_KEY` present; root `.env.local`: zero `GEMINI*`, zero `DATABASE_URL`, zero `SUPABASE_SECRET_KEY` |
| Built `apps/api` live smoke test (port `4099`) | **PASS** | `GET /api/v1/health` → `200`, echoed `X-Request-Id: p18-smoke-001`, `supabaseConfigured: true`, `supabaseAdminConfigured: true`, `drizzleConfigured: true`, `geminiConfigured: true`, `geminiModel: "gemini-3.8-flash"`; `POST /api/v1/ai/generate-text` without JWT → `401 UNAUTHENTICATED`, echoed `X-Request-Id: p18-smoke-002`; malformed JSON → `400 INVALID_JSON`; clean `SIGTERM` shutdown |
| Prior live `ai_usage_logs` confirmation | **PASS** | Verified post-Prompt 16 `tutor` row recorded `status: "success"`, `model: "gemini-3.8-flash"`, `inTok: 218`, `outTok: 426` |
| Live `gemini-3.8-flash` latency measurement | **PASS** | Direct generation completed in `53,513 ms` (confirming why `25s`/`35s` failed and `60s`/`68s` is required) |

---

## 7. Remaining Limitations & Manual Steps

- **Restart running dev servers:** Restart `npm run dev:api` and `npm run dev:web` so the updated `GEMINI_TIMEOUT_MS=60000` environment variable and new Server Action/UI code take effect.
- **Gemini Free Tier quota:** `gemini-3.8-flash` on the Free Tier enforces `5 requests/minute` (`429 RESOURCE_EXHAUSTED`, `retryDelay: ~56s`) and exhibits variable latency (`4s–54s` observed). Moving to a paid Gemini tier or a faster model will reduce both latency and `429` frequency.
- **Authenticated browser click-through:** Not executed automatically because no user account password is stored or requested. After restarting the servers, send a short, normal, and detailed prompt in `/ai/tutor` while signed in and confirm correlated `requestId` timing logs across both terminals.

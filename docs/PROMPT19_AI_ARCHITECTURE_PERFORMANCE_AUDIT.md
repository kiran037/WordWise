# PROMPT 19 — WordWise AI Architecture Audit & Ultra-Low-Latency Optimization

**Status:** PASS (Stage A audit + Stage B optimizations implemented, benchmarked, built, and smoke-tested)  
**Project:** WordWise (`/Users/xeoren/Desktop/WordWise`)  
**Date:** 2026-12-25

---

## 1. Architecture Overview (Before vs. After)

### Before (Non-Streaming, Legacy Model, Sequential DB RTTs)

```mermaid
flowchart LR
    B[Browser AiChatClient] --> SA[Next.js Server Action]
    SA --> A1["Supabase Auth + profile + roles (serial)"]
    A1 --> A2["ai_conversations + ai_messages + ai_user_preferences (serial)"]
    A2 --> API["Express apps/api /generate-text"]
    API --> A3["Supabase Auth + profile + roles + perms (serial)"]
    A3 --> A4["ai_feature_config + ai_usage_logs count (serial)"]
    A4 --> G["new GoogleGenAI() -> gemini-3.8-flash (non-streaming)"]
    G --> W["Wait 20s-53.5s for full response"]
    W --> DBW["Await ai_usage_logs + ai_messages + ai_conversations"]
    DBW --> B
```

### After (SSE Streaming, Model Router, In-Memory RAG, Parallel DB, L1 Cache)

```mermaid
flowchart LR
    B[Browser AiChatClient] -->|"POST /api/ai/tutor/stream (SSE)"| PRX[Next.js Streaming Proxy]
    PRX -->|"Bearer JWT + X-Request-Id"| API["Express POST /api/v1/ai/tutor/stream"]
    API --> AUTH["requireAuth: parallel profile + roles"]
    AUTH --> PAR["Promise.all: prefs + history(8) + conv"]
    PAR --> RAG["In-Memory Vocab RAG (~0.47ms, 546 words)"]
    PAR --> CFG["60s TTL ai_feature_config cache + quota count"]
    RAG --> RT["ai-router.ts"]
    CFG --> RT
    RT -->|"tutor/fast: gemini-3.1-flash-lite"| G["Singleton GoogleGenAI generateContentStream()"]
    RT -->|"smart_quiz: gemini-2.5-flash (think0)"| GJ["JSON + Singleflight L1 Cache (public tools)"]
    G -->|"SSE delta chunks (~1.3s TTFT)"| B
    G -->|"On complete (once)"| DB["Parallel ai_messages + conv update; async usage log"]
```

---

## 2. Performance Baseline & Root Causes

Measurements taken directly against the live WordWise stack on `2026-12-24`/`2026-12-25`:

| Component | Baseline (Before) | Root Cause Identified |
| --- | --- | --- |
| Primary LLM (`gemini-3.8-flash`) | **`53,513 ms`** total; aborted **`>35,005 ms`** even with `thinkingBudget: 0` | Severe Free Tier model latency on `gemini-3.8-flash` |
| Delivery mode | Non-streaming (`await generateContent`) | User waited for 100% of output tokens before seeing a single word |
| `GoogleGenAI` client | Reconstructed per request | No client reuse / HTTP keep-alive |
| Sequential Supabase RTT (per query) | **`~179 ms`** remote network RTT (`EXPLAIN ANALYZE` server execution was only **`0.058 ms`**) | `11–14` sequential DB HTTP hops added **`~2.0–2.5s`** pure wait time around every AI call |
| `ai_feature_config` | Queried from Supabase on every AI call | Rarely changes; ideal for 60s TTL cache |
| `ai_usage_logs` success write | Awaited synchronously before returning | Added `~180 ms` tail latency after generation finished |
| Prompt preamble & history | ~105-word preamble + `12` prior messages | Unnecessary repeated prompt tokens |
| Public JSON caching | Only `explainer` and `comparison` in DB (no model/prompt version in key, no L1, no singleflight) | Duplicate concurrent requests wasted quota |

---

## 3. Live Gemini Model Benchmark

All 32 `generateContent` models visible to the project API key were listed via `ai.models.list()`. Candidate Flash/Lite models were benchmarked live with streaming (`generateContentStream`) and structured JSON quiz generation (`generateContent` with `responseMimeType: "application/json"`).

| Model | Task | Status | TTFT | Total Time | In/Out/Think Tok | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **`gemini-3.1-flash-lite`** | Word comparison (`affect`/`effect`) | **OK** | **`1,319 ms`** | **`1,740 ms`** | 15 / 141 / 0 | Clean Markdown, fast |
| **`gemini-3.1-flash-lite`** | Simple definition (`pragmatic`) | **OK** | **`1,301 ms`** | **`1,390 ms`** | 15 / 54 / 0 | **~38× faster** than legacy `3.8-flash` |
| **`gemini-3.1-flash-lite`** | Grammar correction | **OK** | **`1,303 ms`** | **`2,008 ms`** | 18 / 125 / 0 | Clean explanation, no LaTeX |
| **`gemini-3.1-flash-lite`** | 3 example sentences (`resilient`) | **OK** | `6,051 ms` | `6,721 ms` | 21 / 176 / 0 | Variance spike still **8× faster** than `3.8-flash` |
| **`gemini-3.1-flash-lite`** | 3-Q JSON Quiz | **OK (`valid: true`)** | — | **`2,097 ms`** | 56 / 402 / 0 | Valid 4-option unique JSON |
| **`gemini-2.5-flash` (`think0`)** | 3-Q JSON Quiz | **OK (`valid: true`)** | — | **`2,066 ms`** | 56 / 408 / 0 | Tied fastest for structured JSON |
| **`gemini-2.5-flash` (`think0`)** | Grammar correction | **OK** | `4,612 ms` | `4,887 ms` | 18 / 152 / 0 | Good accuracy (emitted LaTeX `$\rightarrow$`) |
| **`gemini-2.5-flash` (`think0`)** | Word comparison | **OK** | `5,137 ms` | `5,375 ms` | 15 / 96 / 0 | Solid fallback |
| `gemini-3.5-flash-lite` | Word comparison | **OK** | `4,813 ms` | `5,126 ms` | 15 / 96 / 0 | Consistent ~4.8–5.1s |
| `gemini-3.5-flash-lite` | Simple definition | **OK** | `4,614 ms` | `4,786 ms` | 15 / 61 / 0 | Consistent |
| `gemini-3.5-flash-lite` (`think0`) | Word comparison | **HTTP 400** | — | 895 ms | — | Rejects `thinkingBudget: 0` |
| `gemini-3.5-flash` (`think0`) | Word comparison | **OK** | `9,489 ms` | `9,937 ms` | 15 / 122 / 0 | Slower than `3.1-flash-lite` & `2.5-flash` |
| `gemini-3.6-flash` (`think0`) | Word comparison | **HTTP 503** | — | 1,193 ms | — | High demand / overloaded |
| `gemini-3.7-flash` (`think0`) | Word comparison | **Aborted** | — | `>20,004 ms` | — | Exceeded 20s cutoff |
| `gemini-3.8-flash` (`think0`) | Word comparison | **Aborted** | — | `>35,005 ms` | — | Still stalled even with `thinkingBudget: 0` |
| `gemini-3.8-flash` (baseline P18) | Short prompt | **OK** | — | **`53,513 ms`** | 18 / 225 / 0 | Legacy default |
| `gemini-2.5-flash-lite` | Word comparison | **HTTP 404** | — | 564 ms | — | Deprecated / unavailable |

> **Key Model Insight:** `gemini-3.1-flash-lite` is the clear winner for interactive/fast tasks (median TTFT **~1.3s**, total **~1.4–2.1s** on 4/5 tasks). `gemini-2.5-flash` with `thinkingBudget: 0` is ideal for structured JSON quiz generation (**`2,066 ms`**, valid schema) and serves as the single-hop fallback on `404`/`503`/`429`.

---

## 4. Task-Specific Model Router (`apps/api/src/lib/ai-router.ts`)

| Feature | Model | Fallback | Thinking Budget | RAG | L1 Cache | Timeout Cap |
| --- | --- | --- | --- | --- | --- | --- |
| `tutor`, `conversation` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | Yes (top 3) | **No** (private) | `30s` |
| `explainer` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | Yes (top 3) | Yes (`6h`) | `25s` |
| `comparison` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | Yes (top 3) | Yes (`6h`) | `25s` |
| `sentence_builder` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | Yes (top 3) | Yes (`2h`) | `25s` |
| `discovery` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | No | Yes (`1h`) | `25s` |
| `smart_quiz` | **`gemini-2.5-flash`** | `gemini-3.1-flash-lite` | **`0`** | No | No | `35s` |
| `writing`, `daily_plan`, `insights` | `gemini-3.1-flash-lite` | `gemini-2.5-flash` | none | No | **No** (private) | `30s` |

Environment overrides (`GEMINI_MODEL_FAST`, `GEMINI_MODEL_TUTOR`, `GEMINI_MODEL_STRUCTURED`) are documented in `apps/api/.env.example`.

---

## 5. RAG, Embeddings & Vector Search Assessment

### Live Database Inspection
- **Installed extensions:** `pg_stat_statements`, `pgcrypto`, `plpgsql`, `supabase_vault`, `uuid-ossp`. (`vector` / `pgvector` and `pg_trgm` are **NOT** installed.)
- **Existing catalog:** **546** published words across 10 populated categories (~190 KB JSON total).
- **Existing indexes:** `idx_vocabulary_words_search` (GIN `to_tsvector('english', ...)`) and `uq_vocabulary_words_lower_word` (unique btree on `lower(word)`).
- **`EXPLAIN ANALYZE` on GIN FTS:** Server execution time **`0.058 ms`** (Bitmap Index Scan on `idx_vocabulary_words_search`). Remote network RTT: **`~179 ms`**.

### Recommendation: **Do NOT add pgvector or embedding pipelines**
For a 546-word curated catalog, pgvector adds extension management, embedding API costs, sync pipelines, and extra network latency with no meaningful recall advantage over exact + token-ranked lookup.

### Implemented Solution: In-Memory Vocabulary RAG (`apps/api/src/lib/vocab-rag.ts`)
- Loads published public catalog rows once on startup (`warmVocabRagCache()`), refreshes every **10 minutes** (non-blocking stale-while-revalidate).
- Zero private user data ever loaded.
- **Measured live retrieval latency (5 queries):** **`[0.54, 0.30, 0.47, 0.46, 0.51] ms`** (median **`0.47 ms`** vs. `~179 ms` Supabase RTT — **~380× faster**).
- Injects at most **3 compact grounded entries** (~40–60 tokens each) for `tutor`, `conversation`, `explainer`, `comparison`, and `sentence_builder`.

---

## 6. Caching Strategy (`apps/api/src/lib/ai-cache.ts`)

- **Redis / Upstash NOT needed yet:** Single-node Express memory + existing PostgreSQL `ai_generated_content` covers current scale with zero extra services or monthly cost.
- **L1 In-Memory TTL + LRU-like Cache:** Max `500` entries, normalized versioned keys (`feature:promptVersion:model:normalizedKey`), `< 0.1 ms` hit latency.
- **Singleflight Deduplication:** Simultaneous identical cacheable requests share **one** Gemini invocation instead of multiplying cost and triggering `429` rate limits.
- **L2 PostgreSQL Cache:** Reuses existing `ai_generated_content` table and RLS policy (`ai_content_select`).
- **Privacy Guarantee:** Private features (`tutor`, `conversation`, `writing`, `insights`, `daily_plan`, `smart_quiz`) are **never** cached globally.

---

## 7. Genuine SSE Streaming Implementation

End-to-end real token streaming (no fake typing simulation):

1. **Express (`POST /api/v1/ai/tutor/stream` in [ai.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/routes/ai.ts)):**
   - Auth-protected (`requireAuth`) + rate-limited + Zod-validated.
   - Emits `meta`, `delta`, `done`, and `error` SSE events with `X-Accel-Buffering: no`.
   - Parallelizes `ai_user_preferences`, last `8` `ai_messages`, and conversation creation via `Promise.all`.
   - Propagates client disconnect (`res.on("close")`) to abort Gemini token generation immediately.
   - Persists completed user + assistant messages **once** in parallel after stream finishes (never partial/duplicate).
2. **Next.js Proxy (`POST /api/ai/tutor/stream` in [route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/ai/tutor/stream/route.ts)):**
   - Reads Supabase cookie session server-side, forwards Bearer JWT + `X-Request-Id`, streams `upstream.body` straight through, propagates `req.signal` abort.
3. **UI ([ai-chat-client.tsx](file:///Users/xeoren/Desktop/WordWise/src/features/ai/ai-chat-client.tsx)):**
   - Displays `<AiThinkingIndicator />` **only until the first streamed token arrives**, then renders live chunks inside `<AiResponse content={snapshot} animate={false} />`.
   - Includes a **Stop** button during generation, aborts automatically on unmount / "New Chat", and hides Retry for non-retryable error codes.

---

## 8. Database Optimization Audit

- **Implemented:**
  - `apps/api/src/middleware/auth.ts`: Parallelized `profiles` + `user_roles` (`Promise.all`, saves **~180 ms** on every API request).
  - `apps/api/src/lib/gemini.ts`: Cached `ai_feature_config` for `60s` + parallelized config & usage count when cold; fire-and-forget `logUsage` on success paths.
  - `src/app/actions/ai.ts`: Parallelized conversation insert, history fetch (trimmed `12` → `8` msgs), and `correction_style` read.
- **Audit Finding (Documented, NOT modified live without approval):**
  - `ai_usage_logs` has two identical indexes: `idx_ai_usage_user_created` and `idx_ai_usage_user_feature_created` on `(user_id, feature, created_at DESC)`. Dropping one in a future reviewed SQL migration will slightly reduce write overhead.

---

## 9. Prompt Optimization

- Tightened `SAFETY_PREAMBLE` in [prompts.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/prompts.ts) from ~105 words → ~48 words (~55% fewer preamble tokens on every prompt) while retaining every safety constraint.
- Added explicit clean-Markdown formatting guidance (Unicode `→`, no `---` clutter, no LaTeX math arrows).
- Trimmed conversation history window from `12` → `8` prior messages.

---

## 10. Structured Observability

Every AI call emits a secret-free structured line correlated by `X-Request-Id`:

`[WordWise AI] requestId=<uuid> feature=<feat> model=<model> cache=hit|miss|bypass ragHits=<n> ragMs=<ms> dbMs=<ms> ttftMs=<ms> totalMs=<ms> inTok=<n> outTok=<n> status=<ok|cache_hit|cancelled|timeout|error>`

Zero API keys, Authorization headers, passwords, or private message text are logged.

---

## 11. Files Created / Modified

**Created:**
- [ai-router.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/lib/ai-router.ts)
- [vocab-rag.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/lib/vocab-rag.ts)
- [ai-cache.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/lib/ai-cache.ts)
- [route.ts](file:///Users/xeoren/Desktop/WordWise/src/app/api/ai/tutor/stream/route.ts)
- [ai-optimization.test.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/tests/ai-optimization.test.ts)

**Modified:**
- [gemini.ts (backend)](file:///Users/xeoren/Desktop/WordWise/apps/api/src/lib/gemini.ts)
- [ai.ts (routes)](file:///Users/xeoren/Desktop/WordWise/apps/api/src/routes/ai.ts)
- [auth.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/middleware/auth.ts)
- [health.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/routes/health.ts)
- [server.ts](file:///Users/xeoren/Desktop/WordWise/apps/api/src/server.ts)
- [.env.example](file:///Users/xeoren/Desktop/WordWise/apps/api/.env.example)
- [gemini.ts (web)](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/gemini.ts)
- [prompts.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/prompts.ts)
- [ai.ts (actions)](file:///Users/xeoren/Desktop/WordWise/src/app/actions/ai.ts)
- [ai-chat-client.tsx](file:///Users/xeoren/Desktop/WordWise/src/features/ai/ai-chat-client.tsx)

---

## 12. Before-and-After Summary

| Metric | Before (Legacy) | After (Optimized) | Improvement |
| --- | --- | --- | --- |
| AI Tutor TTFT (model level) | ~`20,000–53,513 ms` (no streaming) | **`~1,301–1,319 ms`** (median fast tasks) | **~15×–40× faster** |
| AI Tutor total completion (short Q) | `53,513 ms` (`gemini-3.8-flash`) | **`1,390–2,008 ms`** (`gemini-3.1-flash-lite`) | **~26×–38× faster** |
| Structured 3-Q JSON quiz | legacy `3.8-flash` | **`2,066 ms`** (`gemini-2.5-flash`, `think0`, `valid: true`) | Reliable & fast |
| Vocabulary RAG retrieval | Not implemented (~179ms if DB per call) | **`0.30–0.54 ms`** (median **`0.47 ms`**) | **~380× faster than DB RTT** |
| Repeated public lookup (L1 hit) | Full LLM call | **`< 0.1 ms`** (+ singleflight dedup) | Instant, 0 tokens |
| `requireAuth` DB overhead | 2 serial RTTs (~360ms) | 1 parallel batch (~180ms) | **~180 ms saved / request** |
| Safety preamble size | ~105 words | ~48 words | **~55% smaller** |

---

## 13. Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck` (Next.js + `apps/api`) | **PASS** (`0` errors) |
| `npm run lint` | **PASS** (`0` errors, `0` warnings) |
| `npm test` (web unit tests) | **PASS** (`17/17`) |
| `npm run test:api` (API + Drizzle + router/cache/singleflight) | **PASS** (`16/16`) |
| `npm run build:api` | **PASS** |
| `npm run build:web` | **PASS** (50 routes, including `ƒ /api/ai/tutor/stream`) |
| Live in-memory RAG benchmark (546 published words) | **PASS** (cold `1,331.38 ms` once at startup; warm `[0.54, 0.30, 0.47, 0.46, 0.51] ms`) |
| Built `apps/api` smoke test (port `4099`) | **PASS** (`/api/v1/health` → `200` with `geminiModel: "gemini-3.1-flash-lite"`, `geminiStructuredModel: "gemini-2.5-flash"`; `/api/v1/ai/tutor/stream` without JWT → `401 UNAUTHENTICATED`) |

---

## 14. Infrastructure Cost & Remaining Limitations

- **Added infrastructure cost:** **\$0/month** (no Redis, no pgvector cluster, no embedding API calls).
- **Gemini Free Tier quota:** Still applies per model; single-hop fallback from `gemini-3.1-flash-lite` to `gemini-2.5-flash` improves resilience during `429`/`503` spikes, and L1 + singleflight reduces repeated calls. Upgrading to a paid tier removes the `5 RPM` ceiling and further stabilizes P95 tail latency.
- **L1 cache scope:** Per-process memory (`apps/api`). If WordWise ever scales horizontally across multiple API instances, place Upstash Redis in front of `ai-cache.ts` (same interface).
- **Authenticated browser streaming test:** Not executed automatically because no user account password is stored or requested. Restart `npm run dev:api` and `npm run dev:web` and send a prompt in `/ai/tutor` while signed in to experience live token streaming firsthand.
- **Legacy `apps/api/.env` `GEMINI_MODEL`:** Preserved untouched; `ai-router.ts` now selects `gemini-3.1-flash-lite` / `gemini-2.5-flash` automatically. (The startup log line still echoes `env.geminiModel`, while `/api/v1/health` accurately reports the active routed models.)

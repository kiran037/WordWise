# WordWise — AI Architecture (Google Gemini)

## 1. Request Flow

```mermaid
flowchart LR
  UI["Student / Admin UI (Client Components)"]
  SA["Next.js Server Actions (src/app/actions/ai.ts)"]
  Auth["requireAuth() / requirePermission()"]
  Rate["ai_feature_config + ai_usage_logs Daily Limit"]
  Gemini["src/lib/ai/gemini.ts (@google/genai, server-only)"]
  Zod["src/lib/ai/schemas.ts (Strict Zod v4 Validation)"]
  DB["Supabase PostgreSQL (RLS Protected)"]

  UI --> SA --> Auth --> Rate --> Gemini --> Zod --> DB
```

## 2. Core Modules

| File | Responsibility |
| --- | --- |
| `src/lib/ai/gemini.ts` | Server-only `@google/genai` wrapper, model resolution (`platform_settings.gemini_model` → `GEMINI_MODEL` → `gemini-helium`), timeouts, usage logging, rate limits |
| `src/lib/ai/prompts.ts` | Safety preamble & isolated prompt builders (never mixed with UI) |
| `src/lib/ai/schemas.ts` | Strict Zod v4 request & structured JSON response validation |
| `src/lib/ai/spaced-repetition.ts` | Deterministic SM-2 scheduler (no AI date guessing) |
| `src/app/actions/ai.ts` | Authenticated student Server Actions for all AI features |
| `src/app/actions/ai-admin.ts` | Admin/Super Admin controls (feature limits, model config, draft word review) |

## 3. Caching & Reuse

- Word explanations (`explainer:<word>:<level>`) and word comparisons (`comparison:<sorted-words>`) are cached in `ai_generated_content` so repeated requests avoid redundant Gemini calls.
- AI Smart Quizzes reuse the existing server-graded `quiz_attempts` / `quiz_questions` tables so correct answers are never exposed before submission.
- Discovered words save as `pending_review` drafts and **never** overwrite `vocabulary_words` without explicit admin approval.

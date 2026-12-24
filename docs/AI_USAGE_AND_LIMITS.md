# WordWise — AI Usage Limits & Cost Controls

Default limits seeded in `public.ai_feature_config` (configurable by Super Admins at `/admin/ai`):

| Feature Key | Enabled | Daily Limit / User | Max Input Chars |
| --- | :---: | :---: | :---: |
| `tutor` | Yes | 60 | 2,000 |
| `explainer` | Yes | 50 | 800 |
| `writing` | Yes | 30 | 5,000 |
| `smart_quiz` | Yes | 20 | 600 |
| `conversation` | Yes | 50 | 2,000 |
| `sentence_builder` | Yes | 40 | 400 |
| `comparison` | Yes | 30 | 300 |
| `discovery` | Yes | 30 | 500 |
| `insights` | Yes | 15 | 400 |
| `daily_plan` | Yes | 15 | 400 |

Additional controls:
- **Conversation history cap:** Sends at most the last 12 prior messages per request.
- **Timeout guard:** `AbortController` enforces `GEMINI_TIMEOUT_MS` (default `25000` ms).
- **Caching:** Word explanations and comparisons are cached via `cache_key` in `ai_generated_content`.
- **Usage logging:** Every request logs tokens, status (`success`, `error`, `rate_limited`, `timeout`, `unconfigured`), and optional USD estimate (computed from `GEMINI_INPUT_PRICE_PER_1M` / `GEMINI_OUTPUT_PRICE_PER_1M`).
- **Known limitation:** Live Gemini API calls, streaming UX, and token billing accuracy require a valid `GEMINI_API_KEY` and live Supabase database (`006_ai_platform.sql`) to test end-to-end.

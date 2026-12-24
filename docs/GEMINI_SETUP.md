# Google Gemini API Setup Guide

## 1. Obtain a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/).
2. Create or select a project and generate an API key.
3. **Never** commit this key to Git or prefix it with `NEXT_PUBLIC_`.

## 2. Configure Environment Variables (`.env.local`)

```env
GEMINI_API_KEY=your_server_side_gemini_api_key
GEMINI_MODEL=gemini-helium
GEMINI_TIMEOUT_MS=25000
GEMINI_INPUT_PRICE_PER_1M=1.50
GEMINI_OUTPUT_PRICE_PER_1M=7.50
```

## 3. Run Database Migration `006`

Execute `supabase/migrations/006_ai_platform.sql` in the Supabase SQL Editor (after `001`–`005`). This creates all AI conversation, usage, configuration, recommendation, spaced repetition, and daily plan tables with RLS enabled.

## 4. Verify Availability

1. Sign in to WordWise and navigate to `/ai`.
2. Confirm the status badge shows `Gemini Ready · gemini-helium` (instead of `GEMINI_API_KEY not configured`).
3. Admins/Super Admins can monitor live request counts and update the active model from `/admin/ai`.

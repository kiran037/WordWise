# WordWise — AI Security & Safety Controls

1. **Server-Only Key Isolation:** `GEMINI_API_KEY` is read strictly inside `src/lib/ai/gemini.ts` (`import "server-only"`). It is never bundled into client JavaScript or returned in responses/errors.
2. **Authentication & RLS:** Every AI Server Action calls `requireAuth()`. All conversation, message, preference, recommendation, schedule, and daily plan tables enforce `user_id = auth.uid()` RLS isolation.
3. **Prompt Injection Defense:** `SAFETY_PREAMBLE` in `src/lib/ai/prompts.ts` treats all student inputs strictly as untrusted data and prohibits revealing system prompts, credentials, or deviating from English education.
4. **Strict Output Validation:** Every structured Gemini response is stripped of accidental markdown fences, JSON-parsed inside `try/catch`, and validated with strict Zod v4 schemas (rejecting malformed JSON, duplicate quiz options, or mismatched answers).
5. **Library Integrity:** AI never silently overwrites `vocabulary_words`. Discovered words enter `ai_generated_content` with `review_status = 'pending_review'` until explicitly approved by an admin with `vocabulary:write`.
6. **Immutable Audit Logs:** Admin model changes, feature-limit edits, and draft approvals/rejections are recorded in `admin_audit_logs`.

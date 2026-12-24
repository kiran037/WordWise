# PROMPT 20 — AI Tutor Saved History: Audit & Fix Report

**Status:** PASS (Root cause reproduced live & fixed; full DB persistence/cascade/ownership verified live; all tests & builds pass; authenticated browser click-through pending local restart + sign-in)  
**Project:** WordWise (`/Users/xeoren/Desktop/WordWise`)  
**Date:** 2026-12-25

---

## 1. Root Cause (Proven Live Against Supabase)

Inspecting the live database revealed **1 conversation** (`ee52353b-46a8-4421-8487-24e08c23aed2`, updated `2026-12-24T20:43:17.525Z`) and **`0` rows in `ai_messages`**, even though `ai_usage_logs` showed **3 successful `tutor` generations**.

**Exact cause:**  
Both `POST /api/v1/ai/tutor/stream` (`apps/api/src/routes/ai.ts`) and `sendTutorMessageAction` (`src/app/actions/ai.ts`) ran a bulk `.insert([...])` with **mismatched object keys**:
- User row: `{ conversation_id, user_id, role, content }` (**missing `metadata`**)
- Assistant row: `{ conversation_id, user_id, role, content, metadata: { model } }`

PostgREST normalizes array inserts across the union of keys and passed `NULL` for the user row's `metadata` column, violating `ai_messages.metadata NOT NULL DEFAULT '{}'::jsonb`. Reproducing this exact call live returned:

```text
23502: null value in column "metadata" of relation "ai_messages" violates not-null constraint
```

Because **neither handler inspected `{ error }` on the insert result**, every single exchange silently failed to save any messages while `ai_conversations` was still created and updated.

### Additional Defects Found & Fixed
1. **Orphaned empty conversations on failed AI calls:** Conversations were inserted *before* Gemini succeeded, leaving empty rows in Saved History on errors/timeouts.
2. **Missing preview & timestamp in Saved History:** Pages only queried `id, title, scenario, learning_level` (no `updated_at`, no latest-message preview).
3. **Unvalidated `?c=` URL parameter:** Invalid UUIDs, deleted IDs, or unauthorized conversation IDs were not validated before setting `activeId`.
4. **Full-page reload on history click & missing URL cleanup:** Clicking a history item used `<a href="?c=...">` instead of smooth client-side switching with race-condition protection; deleting the active chat or clicking **New Chat** left `?c=<deleted-id>` in the URL.
5. **Silent deletion failures & missing `404` checks:** `DELETE /api/v1/ai/conversations/:id` and `deleteConversationAction` did not verify `.select("id")` row count.
6. **Message ordering tie-breaks:** Batch-inserted user/assistant pairs could share the exact same `created_at` millisecond.

---

## 2. Database & Security Audit

Live read-only inspection confirmed the existing schema and security policies are sound (no schema changes or migrations were required):

- **RLS enabled:** `ai_conversations` (`relrowsecurity = true`), `ai_messages` (`relrowsecurity = true`).
- **Policies:**
  - `ai_conv_own_all` (`ALL` for `authenticated`): `((user_id = auth.uid()) AND is_account_active())` (both `USING` and `WITH CHECK`).
  - `ai_msg_own_all` (`ALL` for `authenticated`): `((user_id = auth.uid()) AND is_account_active())` (both `USING` and `WITH CHECK`).
- **Foreign Keys (all `ON DELETE CASCADE`):**
  - `ai_conversations.user_id → auth.users(id)`
  - `ai_messages.conversation_id → ai_conversations(id)`
  - `ai_messages.user_id → auth.users(id)`
- **Constraints:** `ai_messages.metadata NOT NULL`, `role IN ('user','assistant')`, `char_length(content) <= 12000`, `ai_conversations.mode IN ('tutor','conversation')`, `char_length(title) <= 140`.
- **Triggers:** `trg_ai_conversations_updated_at`.
- **Note on pre-existing orphaned row:** Conversation `ee52353b-46a8-4421-8487-24e08c23aed2` (created before this fix) has `0` messages and was left untouched per safety rules; you can remove it cleanly with the **Delete** button in Saved History.

---

## 3. Fixes Applied

### Shared Helpers
- **[history.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/history.ts)** (new): Pure helpers for `isValidUuid`, deterministic `buildConversationTitle` (no extra Gemini calls!), Markdown-stripped `buildMessagePreview`, and compact `formatHistoryTimestamp`.
- **[history.server.ts](file:///Users/xeoren/Desktop/WordWise/src/lib/ai/history.server.ts)** (new): Zero-N+1 `loadUserConversations` (1 query for metadata + 1 batch query for previews) and `loadConversationMessages` (UUID check, ownership + mode check, chronological ordering with role tie-break).

### Backend & Persistence
- **[ai.ts (Express routes)](file:///Users/xeoren/Desktop/WordWise/apps/api/src/routes/ai.ts)**:
  - Fixed `PGRST102`/`23502` on BOTH `POST /api/v1/ai/tutor` and `POST /api/v1/ai/tutor/stream` by passing explicit `metadata: {}` on user rows, `metadata: { model }` on assistant rows, explicit staggered `created_at` timestamps (`nowMs`, `nowMs + 1`), and checking `msgRes.error` (never silent!).
  - Deferred new `ai_conversations` creation until after Gemini succeeds (prevents empty orphaned rows).
  - Verified ownership & mode before reading history or appending to an existing `conversationId`.
  - Added `GET /api/v1/ai/conversations/:id/messages` and enhanced `GET /api/v1/ai/conversations` with optional `?mode=` and batch `lastMessagePreview`.
  - Updated `DELETE /api/v1/ai/conversations/:id` to return `404` when no row is deleted.
- **[ai.ts (Server Actions)](file:///Users/xeoren/Desktop/WordWise/src/app/actions/ai.ts)**:
  - Applied identical persistence, deferred-create, ownership, and explicit error-check fixes to `sendTutorMessageAction`.
  - Added `getConversationsAction` and `getConversationMessagesAction`.
  - Updated `deleteConversationAction` to validate UUID and return `404 NOT_FOUND` if no owned row was deleted.

### Pages & Saved History UI
- **[tutor/page.tsx](file:///Users/xeoren/Desktop/WordWise/src/app/(student)/ai/tutor/page.tsx)** & **[conversation/page.tsx](file:///Users/xeoren/Desktop/WordWise/src/app/(student)/ai/conversation/page.tsx)**:
  - Use `loadUserConversations` + `loadConversationMessages` in parallel; pass `initialHistoryError`, `initialNotice`, and verified `initialConversationId` (never leaks or binds invalid/unauthorized `?c=` IDs).
- **[ai-chat-client.tsx](file:///Users/xeoren/Desktop/WordWise/src/features/ai/ai-chat-client.tsx)**:
  - Smooth client-side conversation switching with `openSeqRef` race-condition protection and instant `window.history.replaceState` URL sync (`/ai/tutor?c=<id>`).
  - Saved History cards now display **title**, **latest-message preview**, **relative updated time**, active highlighting, and accessible delete control.
  - Real-time list updates on SSE `done` event (prepends new conversations or bumps continued ones to top with fresh preview & timestamp).
  - Complete **loading skeletons**, **empty state** (`"Your conversations will appear here."`), **error state + Retry**, **refresh button**, and URL cleanup when starting a new chat or deleting the active conversation.
  - Surfaces delete errors cleanly instead of ignoring failures.

---

## 4. Verification & Live Evidence

### Live Supabase Reproduction & Fix Verification (with Clean Teardown)
Created a temporary conversation inside the real database, ran the old vs. new inserts, verified security + cascade delete, and removed all temporary data:

```text
OLD_MISMATCHED_INSERT: 23502: null value in column "metadata" of relation "ai_messages" violates not-null constraint
NEW_UNIFORM_INSERT: OK
FETCHED_COUNT: 2 ROLES: [ 'user', 'assistant' ]
OTHER_OWNER_READ: DENIED (0 rows)
CLEANUP_DELETED_CONV: OK REMAINING_MSGS: 0
```

### Automated Checks

| Check | Result | Evidence |
| --- | --- | --- |
| `npm run typecheck` (Next.js + `apps/api`) | **PASS** | `0` errors |
| `npm run lint` | **PASS** | `0` errors, `0` warnings |
| `npm test` (incl. new [ai-history.test.ts](file:///Users/xeoren/Desktop/WordWise/tests/ai-history.test.ts)) | **PASS** | `21/21` passed |
| `npm run test:api` | **PASS** | `16/16` passed |
| `npm run build:api` | **PASS** | Compiled cleanly |
| `npm run build:web` | **PASS** | All 50 routes built cleanly |

---

## 5. Remaining Limitations & Next Steps

- **Authenticated browser click-through:** Not run automatically because no user account password is stored or requested. Restart `npm run dev:api` and `npm run dev:web`, sign in locally, and walk through **Create → History preview → Refresh → Reopen → Continue → Delete** on desktop and mobile.
- **Legacy orphaned conversation:** You can delete the earlier empty conversation (`Explain the difference between 'affect' and 'effect' with ex…`) directly from Saved History once restarted.

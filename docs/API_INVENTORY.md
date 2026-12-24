# WordWise 2.0 — Standalone Node.js REST API Inventory (`apps/api`)

Base URL (local): `http://localhost:4000/api/v1`

All responses use a consistent JSON envelope:
- Success: `{ "ok": true, "data": { ... }, "requestId": "<uuid>" }`
- Error: `{ "ok": false, "error": { "code": "...", "message": "...", "details?": ... }, "requestId": "<uuid>" }`

All protected routes verify the caller's Supabase Bearer JWT via `supabase.auth.getUser(token)` and load authoritative profile status, roles, and permissions from PostgreSQL. Client-supplied roles are never trusted.

## 1. Health & Identity
| Method | Endpoint | Auth | Permission / Role | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | None | Safe liveness/readiness flags (zero secrets). |
| `GET` | `/auth/me` | Bearer JWT | Active user | Authoritative session identity, roles, permissions. |

## 2. Student Learning Endpoints (`/student/*`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/student/dashboard` | Bearer JWT | Live DB counts, average quiz accuracy, daily goal, categories, recent attempts. |
| `GET` | `/student/categories` | Bearer JWT | Visible categories sorted by `display_order`. |
| `GET` | `/student/vocabulary` | Bearer JWT | Paginated search/filter over published words (`q`, `category`, `difficulty`, `page`, `pageSize`). |
| `GET` | `/student/vocabulary/:slug` | Bearer JWT | Detailed published word entry with examples, synonyms, antonyms. |
| `GET` | `/student/wotd` | Bearer JWT | Pinned or deterministic daily Word of the Day. |
| `GET` | `/student/bookmarks` | Bearer JWT | Caller's saved bookmarks. |
| `POST` | `/student/bookmarks/toggle` | Bearer JWT | Toggle bookmark for `{ wordId }`. |
| `POST` | `/student/progress/toggle` | Bearer JWT | Toggle learned status & increment `times_reviewed`. |
| `GET` | `/student/revision` | Bearer JWT | Spaced-repetition review queue & due count. |
| `POST` | `/student/revision/review` | Bearer JWT | Deterministic SM-2 rating (`easy` \| `medium` \| `difficult`). |
| `GET` | `/student/profile` | Bearer JWT | Caller's own profile record. |
| `PATCH` | `/student/profile` | Bearer JWT | Update `fullName`. |
| `GET` | `/student/settings` | Bearer JWT | Caller's saved settings (theme, goal, pronunciation). |
| `PUT` | `/student/settings` | Bearer JWT | Save settings atomically. |
| `POST` | `/student/feedback` | Bearer JWT | Submit feedback ticket (`open`). |

## 3. Quiz Engine (`/quizzes/*`) — Server-Graded
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/quizzes/attempts` | Bearer JWT | Caller's quiz attempt history. |
| `POST` | `/quizzes/start` | Bearer JWT | Create attempt using admin client so `correct_answer` stays hidden server-side. |
| `GET` | `/quizzes/:attemptId` | Bearer JWT | Fetch attempt questions **without** `correct_answer` or `explanation` while `in_progress`. |
| `POST` | `/quizzes/:attemptId/answer` | Bearer JWT | Lock & grade single answer server-side; finalize attempt score when last question answered. |
| `GET` | `/quizzes/:attemptId/results` | Bearer JWT | Full review (answers & explanations) only after `status = 'completed'`. |

## 4. Gemini AI Endpoints (`/ai/*`) — Rate-Limited (`20/min/user`)
| Method | Endpoint | Auth | Feature Key | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/ai/conversations` | Bearer JWT | `tutor` | Caller's conversation history. |
| `DELETE` | `/ai/conversations/:id` | Bearer JWT | `tutor` | Delete owning user's conversation. |
| `POST` | `/ai/tutor` | Bearer JWT | `tutor` | Patient English tutor with persisted messages. |
| `POST` | `/ai/explain` | Bearer JWT | `explainer` | Structured Zod-validated word explanation. |
| `POST` | `/ai/writing` | Bearer JWT | `writing` | Grammar, tone & vocabulary feedback JSON. |
| `POST` | `/ai/smart-quiz` | Bearer JWT | `smart_quiz` | Generates Zod-validated quiz & saves to server-graded quiz tables preserving real question types. |
| `POST` | `/ai/sentence-builder` | Bearer JWT | `sentence_builder` | Generates 5 natural context sentences. |
| `POST` | `/ai/sentence-check` | Bearer JWT | `sentence_builder` | Checks user's sentence using a target word. |
| `POST` | `/ai/word-comparison` | Bearer JWT | `comparison` | Nuanced side-by-side comparison of two words. |
| `POST` | `/ai/word-discovery` | Bearer JWT | `discovery` | Suggests 6 themed vocabulary words. |

## 5. Admin Endpoints (`/admin/*`) — `admin` or `super_admin`
| Method | Endpoint | Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/admin/overview` | `admin:dashboard` | Real platform counts. |
| `GET` | `/admin/users` | `users:read` | User directory & role assignments. |
| `PATCH` | `/admin/users/:id/status` | `users:manage` | Suspend/reactivate account (blocks self-action, audit-logged). |
| `POST` | `/admin/vocabulary` | `vocabulary:write` | Create vocabulary entry (audit-logged). |
| `PATCH` | `/admin/vocabulary/:id` | `vocabulary:write` | Edit vocabulary entry (audit-logged). |
| `DELETE` | `/admin/vocabulary/:id` | `vocabulary:delete` | Delete vocabulary entry (audit-logged). |
| `POST` | `/admin/categories` | `categories:manage` | Create category (audit-logged). |
| `GET` | `/admin/feedback` | `feedback:manage` | List feedback including admin `internal_notes`. |
| `PATCH` | `/admin/feedback/:id` | `feedback:manage` | Update status & internal notes (audit-logged). |

## 6. Super Admin Endpoints (`/super-admin/*`) — `super_admin` ONLY
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/super-admin/roles` | Roles and mapped permissions. |
| `POST` | `/super-admin/roles/assign` | Grant role (blocks self-modification, audit-logged). |
| `POST` | `/super-admin/roles/revoke` | Revoke role (blocks self-modification & protects last active Super Admin, audit-logged). |
| `GET` | `/super-admin/platform-settings` | Read platform configuration flags. |
| `PUT` | `/super-admin/platform-settings` | Update allowed platform setting (audit-logged). |
| `GET` | `/super-admin/ai-config` | Read per-feature AI limits & toggles. |
| `PUT` | `/super-admin/ai-config/:featureKey` | Update AI feature toggle, daily limit, or input cap (audit-logged). |
| `GET` | `/super-admin/audit-logs` | Immutable administrative audit log tail. |

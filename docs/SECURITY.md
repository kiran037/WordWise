# WordWise 2.0 — Security Architecture & Policy Rationale

## 1. Defense-in-Depth Layers

| Layer | Protection |
| --- | --- |
| **HTTP Security Headers** (`next.config.ts`) | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, restricted `Permissions-Policy`. |
| **Build-Time Secret Isolation** | `src/lib/supabase/admin.ts`, `server.ts`, `session.ts`, `rbac.ts`, and `audit.service.ts` all import `"server-only"` so Next.js refuses to bundle them into Client Components. |
| **Authentication Verification** | Every server check calls `supabase.auth.getUser()` (validating JWT with Supabase Auth) instead of trusting raw cookie payloads (`getSession()`). |
| **Input Validation** | Shared Zod v4 schemas in `src/lib/validation/schemas.ts` validate forms, Route Handlers, and Server Actions before reaching business logic. |
| **Open Redirect Protection** | `src/app/(auth)/auth/callback/route.ts` allows only relative single-slash `next` URLs (rejects `//` and external origins). |
| **PostgreSQL Row Level Security** | Enabled on all 15 application tables. Users cannot read or mutate another user's private records even via direct REST API calls. |
| **Immutable Audit Logs** | `admin_audit_logs` has `INSERT` policies for admins and `SELECT` only for `super_admin`—no `UPDATE` or `DELETE` policies exist. |

## 2. Avoiding Recursive RLS Policies

Naive policies on `user_roles` that query `user_roles` directly cause infinite recursion in PostgreSQL (`42P17`). WordWise avoids this by defining three `SECURITY DEFINER` helpers pinned with `SET search_path = public`:
- `public.is_account_active()` — verifies caller's `profiles.account_status = 'active'`
- `public.has_role(check_role text)` — checks role membership for active callers
- `public.has_permission(check_permission text)` — joins `user_roles → role_permissions → permissions`

All three functions revoke execute from `PUBLIC` and grant execute only to `authenticated`.

## 3. Storage Bucket Security (`wordwise-avatars`)

- **Allowed MIME types:** `image/jpeg`, `image/png`, `image/webp`.
- **Max file size:** `2 MiB` (`2097152` bytes).
- **Ownership enforcement:** Upload, update, and delete policies verify `(storage.foldername(name))[1] = auth.uid()::text` plus `public.is_account_active()`.
- Users cannot overwrite or delete another user's avatar file.

## 4. Safe Error Handling

API responses use `handleUnexpectedError()` in `src/lib/api/response.ts`: internal details are logged server-side while clients receive a clean, generic error envelope (`{ ok: false, error: { code, message } }`).

## 5. Secrets Checklist

- Never prefix `SUPABASE_SERVICE_ROLE_KEY` (or Phase 3 Gemini keys) with `NEXT_PUBLIC_`.
- Never commit `.env` or `.env.local` (`.gitignore` blocks `.env` and `.env.*` while allowing `.env.example`).
- Rotate keys immediately if accidentally exposed.

# WordWise 2.0 — Role-Based Access Control (RBAC)

WordWise enforces **4 roles** across three independent layers:
1. Next.js `src/proxy.ts` (session & protected-route gating)
2. Server-side authorization helpers in `src/lib/permissions/rbac.ts` (`requireAuth`, `requireRole`, `requirePermission`)
3. PostgreSQL Row Level Security (`public.has_role()`, `public.has_permission()`, `public.is_account_active()`)

> **Important:** `guest` represents an unauthenticated visitor and has **no database row**.

## 1. Permission Matrix

| Capability / Permission | Guest | Student | Admin | Super Admin |
| --- | :---: | :---: | :---: | :---: |
| Public landing, login & registration pages | Yes | Yes | Yes | Yes |
| `vocabulary:read` — Browse, search, filter words | — | Yes | Yes | Yes |
| `progress:own` — Learn/unlearn own words | — | Yes | Yes | Yes |
| `bookmarks:own` — Manage own bookmarks | — | Yes | Yes | Yes |
| `quizzes:own` — Take quizzes & view own history | — | Yes | Yes | Yes |
| `profile:own` — View/edit own profile & avatar | — | Yes | Yes | Yes |
| `settings:own` — Theme, daily goal, preferences | — | Yes | Yes | Yes |
| `feedback:create` — Submit feedback | — | Yes | Yes | Yes |
| `admin:dashboard` — Access `/admin` overview | — | — | Yes | Yes |
| `vocabulary:write` — Create/edit/delete words | — | — | Yes | Yes |
| `categories:manage` — Manage categories | — | — | Yes | Yes |
| `users:read` — View user accounts | — | — | Yes | Yes |
| `users:manage` — Suspend/reactivate standard accounts | — | — | Yes | Yes |
| `analytics:read` — Platform-wide learning analytics | — | — | Yes | Yes |
| `feedback:manage` — Triage feedback reports | — | — | Yes | Yes |
| `roles:manage` — Assign/revoke administrative roles | — | — | — | **Yes** |
| `platform:settings` — Platform-wide configuration | — | — | — | **Yes** |
| `audit:read` — Read immutable `admin_audit_logs` | — | — | — | **Yes** |

## 2. Privilege Escalation Safeguards

- **New signups are always `student`:** Trigger `public.handle_new_user()` never grants `admin` or `super_admin`.
- **Self-role modification is blocked:** `user_roles` allows `INSERT`/`UPDATE`/`DELETE` **only** when `public.has_role('super_admin')` is true.
- **Admins cannot promote themselves:** Admins lack `roles:manage` and cannot write to `user_roles`.
- **Profile updates cannot change status or email:** Trigger `public.protect_profile_sensitive_columns()` rejects non-privileged updates to `account_status` or `email`.
- **Frontend checks are UX-only:** Every Route Handler, Server Action, and Admin Server Component verifies permissions server-side against Supabase.

## 3. Secure Initial Super Admin Provisioning

1. Register and verify your chosen account through normal Supabase Auth signup.
2. Run the trusted server-side CLI script once from a secure machine:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co" \
   SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY" \
   BOOTSTRAP_SUPER_ADMIN_EMAIL="owner@example.com" \
   node scripts/provision-super-admin.mjs
   ```
3. The script assigns `super_admin` in `user_roles` and writes an immutable `BOOTSTRAP_SUPER_ADMIN` entry in `admin_audit_logs`.
4. Unset `SUPABASE_SERVICE_ROLE_KEY` from local shell history when finished.

# WordWise 2.0 — Authentication Architecture

WordWise uses **Supabase Auth** integrated with Next.js App Router via **`@supabase/ssr`** cookie-based sessions.

## 1. Authentication Flow

```mermaid
sequenceDiagram
  participant User as Browser
  participant Proxy as src/proxy.ts
  participant App as Next.js Server / Callback
  participant Auth as Supabase Auth
  participant DB as PostgreSQL (RLS)

  User->>Proxy: GET /dashboard
  Proxy->>Auth: supabase.auth.getUser()
  Auth-->>Proxy: No valid user
  Proxy-->>User: 302 Redirect -> /login?next=/dashboard

  User->>Auth: Sign Up / Sign In / Google OAuth
  Auth-->>User: Verification / PKCE code redirect
  User->>App: GET /auth/callback?code=...&next=/dashboard
  App->>Auth: exchangeCodeForSession(code)
  Auth-->>App: Secure session cookies
  App-->>User: 302 Redirect -> /dashboard

  User->>DB: Queries scoped by auth.uid() & RLS
  DB-->>User: Own profile, progress, bookmarks, quizzes
```

## 2. Planned Auth Flows (Foundations Ready; Full Forms in Phase 2)

| Flow | Route / Handler | Status in Phase 1 |
| --- | --- | --- |
| Email + password registration | `/register` | Foundation shell + Zod `registerSchema` ready |
| Email verification & OAuth callback | `/auth/callback` (`route.ts`) | **Implemented** with open-redirect guard |
| Login & session persistence | `/login` + `src/proxy.ts` | Cookie refresh & redirect guard implemented |
| Forgot & reset password | `/forgot-password`, `/reset-password` | Routes reserved in `src/config/site.ts` (Phase 2) |
| Google OAuth | Configurable via `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` | Config flag ready; requires Google Cloud + Supabase setup |
| Logout | Server Action / browser `signOut()` | Phase 2 UI + cache reset |
| Automatic profile provisioning | `on_auth_user_created` trigger | **Implemented** in `002_rls_and_storage.sql` |
| Account suspension handling | `is_account_active()` + `getAuthContext()` | **Implemented** at DB and server layers |

## 3. Separate Role Experiences

- **Guests:** Public landing (`/`), login (`/login`), registration (`/register`).
- **Students:** Personal dashboard and learning routes (`/dashboard`, `/vocabulary`, `/quizzes`, `/progress`, `/bookmarks`, `/profile`, `/settings`).
- **Admins & Super Admins:** Dedicated `/admin` routes verified server-side via `hasPermission(auth, "admin:dashboard")` (and `roles:manage` / `audit:read` for Super Admin).

## 4. Required Redirect URLs (Configure in Supabase Dashboard)

Under **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (update to your production Vercel URL when deployed)
- **Additional Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `https://YOUR_PRODUCTION_DOMAIN/auth/callback`

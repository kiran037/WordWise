# WordWise 2.0 — Deployment Architecture

Because WordWise 2.0 uses **Next.js App Router** with server-side Route Handlers, Server Actions, and cookie-based `@supabase/ssr` authentication, it requires a **Node.js-compatible hosting platform** (such as **Vercel**) paired with **Supabase**. The older static-only GitHub Pages model applies only to the preserved v1 HTML/CSS/JS build.

## 1. Environment Variables

Copy `.env.example` to `.env.local` for local development (never commit `.env.local`):

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Base app URL (`http://localhost:3000` locally; Vercel URL in production) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable/anon key (safe for browser; protected by RLS) |
| `NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH` | Public | Set `"true"` once Google OAuth credentials are configured |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Trusted admin/bootstrap key; **never** prefix with `NEXT_PUBLIC_` |
| `BOOTSTRAP_SUPER_ADMIN_EMAIL` | **Server-only (temp)** | Used only during one-time CLI Super Admin provisioning |

## 2. Supabase Project Setup Checklist

1. Create a new project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy **Project URL** and **Publishable / Anon Key** into `.env.local`.
3. Execute SQL migrations in order via **SQL Editor** (or `supabase db push` with CLI):
   - `001_initial_schema.sql`
   - `002_rls_and_storage.sql`
   - `003_seed_rbac.sql`
   - `004_seed_vocabulary.sql`
4. Verify bucket `wordwise-avatars` exists under **Storage** (2 MB limit; JPEG/PNG/WebP).
5. Configure **Authentication → URL Configuration** with localhost & production `/auth/callback` redirect URLs.
6. *(Optional)* Enable **Google OAuth** provider in Supabase Auth using your Google Cloud OAuth Client ID/Secret.
7. Run `scripts/provision-super-admin.mjs` once to grant the initial `super_admin` role.

## 3. Local Development

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase URL & publishable key
npm run dev
```

Verify quality checks before any deployment:

```bash
npm run typecheck
npm run lint
npm run build
```

## 4. Vercel Deployment (When Ready in Phase 2/3)

1. Push the approved branch to GitHub.
2. Import the repository into Vercel (framework auto-detected: **Next.js**).
3. Add all required environment variables in Vercel Project Settings (**Production** & **Preview**).
4. Deploy and update Supabase Auth **Site URL** + **Redirect URLs** to match the assigned Vercel domain.

> **Do not deploy yet:** Phase 1 establishes the architecture and foundation only.

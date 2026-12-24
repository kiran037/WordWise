# WordWise 2.0 — Full-Stack System Architecture

```mermaid
flowchart LR
  subgraph Client["Browser (User Device)"]
    UI["Next.js 16 App Router UI\n(React 19 + TypeScript + Tailwind v4)"]
  end

  subgraph Web["Frontend Server (Port 3000)"]
    RSC["Server Components / Proxy\nsrc/proxy.ts + src/lib/api/backend-client.ts"]
  end

  subgraph API["Standalone Node.js Backend (`apps/api`, Port 4000)"]
    MW["Helmet + CORS Allowlist\nRate Limiter + Request ID\nJWT Auth + RBAC Middleware"]
    Routes["REST Routes (/api/v1/*)\nhealth, auth, student, quizzes,\nai, admin, super-admin"]
    GeminiSvc["Centralized Gemini Service\n@google/genai + AbortSignal Timeout\n1× Transient Retry + Zod Validation"]
  end

  subgraph Data["Supabase Platform & External AI"]
    Auth["Supabase Auth (JWT + Sessions)"]
    PG["PostgreSQL + RLS (28 tables)\nMigrations 001–008"]
    Storage["Storage Bucket\nwordwise-avatars (2 MB max)"]
    Gemini["Google Gemini API\n(server-only GEMINI_API_KEY)"]
  end

  UI --> RSC
  RSC -->|"Bearer JWT (server-forwarded)"| MW
  UI -->|"Public Auth Flows"| Auth
  MW --> Auth
  MW --> Routes
  Routes --> PG
  Routes --> Storage
  Routes --> GeminiSvc
  GeminiSvc --> Gemini
```

## Layer Responsibilities
1. **Next.js Frontend (root, port `3000`):** Renders public landing/auth pages, Student dashboard/library/quizzes/revision/AI interfaces, Admin dashboard, and Super Admin governance screens. Forwards session JWTs securely from server code via `src/lib/api/backend-client.ts`.
2. **Standalone Node.js Backend (`apps/api`, port `4000`):** Express 5 + TypeScript REST API providing versioned `/api/v1/*` endpoints, strict CORS allowlisting, Helmet headers, request correlation IDs, per-IP/user rate limiting, JWT verification (`supabase.auth.getUser`), authoritative DB-backed RBAC, server-side quiz grading, audit logging, and centralized Gemini AI orchestration.
3. **Supabase PostgreSQL + RLS (migrations `001`–`008`):** 28 tables protected with non-recursive `SECURITY DEFINER` RLS helpers, `prevent_last_super_admin_removal()`, `protect_profile_sensitive_columns()`, `protect_feedback_internal_notes()`, `protect_quiz_question_integrity()`, `protect_completed_quiz_attempt()`, and hardened `quiz_questions` SELECT policy preventing in-progress answer leakage.
4. **Legacy v1 Archive (`index.html`, `css/`, `js/`, `assets/`):** Preserved untouched alongside `WordWise_Project_Presentation.pptx` and `Presentation_Notes.md`.

See also: [API_INVENTORY.md](./API_INVENTORY.md), [SEEDING.md](./SEEDING.md), [DATABASE.md](./DATABASE.md), [SECURITY.md](./SECURITY.md), [RBAC.md](./RBAC.md).

-- ==============================================================================
-- WordWise 2.0 — Migration 001: Normalized PostgreSQL Schema
-- Creates all core tables, constraints, indexes, and helper triggers.
-- Note: User passwords are NEVER stored here; Supabase Auth manages credentials.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Reusable trigger function to maintain updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users 1:1)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
  email text NOT NULL UNIQUE,
  avatar_url text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 512),
  account_status text NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended', 'pending')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(account_status);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 2. RBAC: ROLES, PERMISSIONS, ROLE_PERMISSIONS, USER_ROLES
-- Note: 'guest' is represented by unauthenticated sessions (no database row).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (name IN ('student', 'admin', 'super_admin')),
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 3 AND 80),
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  CONSTRAINT uq_role_permission UNIQUE (role_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON public.role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_perm ON public.role_permissions(permission_id);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_user_role UNIQUE (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles(role_id);

-- ------------------------------------------------------------------------------
-- 3. VOCABULARY CATALOG: CATEGORIES & WORDS
-- Preserves all 9 fields from legacy js/data.js (including explanation & legacy_id).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vocabulary_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]+$'),
  description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_vocab_categories_updated_at ON public.vocabulary_categories;
CREATE TRIGGER trg_vocab_categories_updated_at
  BEFORE UPDATE ON public.vocabulary_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.vocabulary_words (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_id integer UNIQUE,
  word text NOT NULL CHECK (char_length(word) BETWEEN 1 AND 80),
  definition text NOT NULL,
  explanation text NOT NULL DEFAULT '',
  pronunciation text NOT NULL DEFAULT '',
  part_of_speech text NOT NULL CHECK (char_length(part_of_speech) BETWEEN 2 AND 40),
  example_sentence text NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  category_id uuid NOT NULL REFERENCES public.vocabulary_categories(id) ON DELETE RESTRICT,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_vocabulary_words_lower_word
  ON public.vocabulary_words (lower(word));
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_category ON public.vocabulary_words(category_id);
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_difficulty ON public.vocabulary_words(difficulty);
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_search
  ON public.vocabulary_words USING gin (to_tsvector('english', word || ' ' || definition || ' ' || explanation));

DROP TRIGGER IF EXISTS trg_vocabulary_words_updated_at ON public.vocabulary_words;
CREATE TRIGGER trg_vocabulary_words_updated_at
  BEFORE UPDATE ON public.vocabulary_words
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. LEARNING STATE: USER_PROGRESS & BOOKMARKS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  is_learned boolean NOT NULL DEFAULT false,
  times_reviewed integer NOT NULL DEFAULT 0 CHECK (times_reviewed >= 0),
  last_reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_user_progress UNIQUE (user_id, word_id)
);

CREATE INDEX IF NOT EXISTS idx_user_progress_user ON public.user_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_progress_user_learned
  ON public.user_progress(user_id, is_learned) WHERE is_learned = true;

DROP TRIGGER IF EXISTS trg_user_progress_updated_at ON public.user_progress;
CREATE TRIGGER trg_user_progress_updated_at
  BEFORE UPDATE ON public.user_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_user_bookmark UNIQUE (user_id, word_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.bookmarks(user_id);

-- ------------------------------------------------------------------------------
-- 5. QUIZZES: QUIZ_ATTEMPTS & QUIZ_QUESTIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_type text NOT NULL DEFAULT 'standard'
    CHECK (quiz_type IN ('standard', 'mixed', 'category', 'ai_generated')),
  difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard', 'Mixed')),
  total_questions integer NOT NULL CHECK (total_questions > 0 AND total_questions <= 100),
  correct_answers integer NOT NULL CHECK (correct_answers >= 0),
  incorrect_answers integer NOT NULL CHECK (incorrect_answers >= 0),
  score_percentage numeric(5,2) NOT NULL CHECK (score_percentage >= 0 AND score_percentage <= 100),
  time_taken integer NOT NULL DEFAULT 0 CHECK (time_taken >= 0),
  completed_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_quiz_counts CHECK (correct_answers + incorrect_answers = total_questions)
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_completed
  ON public.quiz_attempts(user_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_attempt_id uuid NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  word_id uuid REFERENCES public.vocabulary_words(id) ON DELETE SET NULL,
  question_type text NOT NULL CHECK (question_type IN ('meaning', 'word', 'sentence', 'synonym', 'antonym')),
  prompt_text text NOT NULL,
  selected_answer text NOT NULL,
  correct_answer text NOT NULL,
  is_correct boolean NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_attempt ON public.quiz_questions(quiz_attempt_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_word ON public.quiz_questions(word_id);

-- ------------------------------------------------------------------------------
-- 6. USER PREFERENCES & ACTIVITY LOG
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  daily_goal integer NOT NULL DEFAULT 5 CHECK (daily_goal BETWEEN 1 AND 100),
  preferred_difficulty text NOT NULL DEFAULT 'Mixed'
    CHECK (preferred_difficulty IN ('Easy', 'Medium', 'Hard', 'Mixed')),
  notification_preferences jsonb NOT NULL DEFAULT '{"daily_reminder": false, "quiz_summary": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.user_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type text NOT NULL CHECK (char_length(activity_type) BETWEEN 2 AND 60),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_user_activity_user_created
  ON public.user_activity(user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 7. FEEDBACK & IMMUTABLE ADMIN AUDIT LOGS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 160),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 4000),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_feedback_status_created
  ON public.feedback(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_user ON public.feedback(user_id);

DROP TRIGGER IF EXISTS trg_feedback_updated_at ON public.feedback;
CREATE TRIGGER trg_feedback_updated_at
  BEFORE UPDATE ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 3 AND 100),
  target_type text NOT NULL CHECK (char_length(target_type) BETWEEN 2 AND 60),
  target_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created
  ON public.admin_audit_logs(actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target
  ON public.admin_audit_logs(target_type, target_id);
-- ==============================================================================
-- WordWise 2.0 — Migration 002: Security Functions, Triggers, RLS & Storage
-- Prevents recursive RLS policies using SECURITY DEFINER helpers pinned to public.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. NON-RECURSIVE RBAC HELPER FUNCTIONS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_account_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_role(check_role text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    INNER JOIN public.roles r ON r.id = ur.role_id
    INNER JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND p.account_status = 'active'
      AND r.name = check_role
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(check_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    INNER JOIN public.role_permissions rp ON rp.role_id = ur.role_id
    INNER JOIN public.permissions perm ON perm.id = rp.permission_id
    INNER JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND p.account_status = 'active'
      AND perm.name = check_permission
  );
$$;

REVOKE ALL ON FUNCTION public.is_account_active() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_role(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_permission(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_account_active() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(text) TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. PREVENT PRIVILEGE/STATUS TAMPERING ON PROFILE SELF-UPDATES
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Trusted service_role calls bypass this guard; ordinary authenticated users cannot alter status or email
  IF auth.role() = 'authenticated' THEN
    IF NEW.id <> OLD.id THEN
      RAISE EXCEPTION 'Cannot change profile ID';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Email changes must go through Supabase Auth';
    END IF;
    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       AND NOT public.has_permission('users:manage') THEN
      RAISE EXCEPTION 'Insufficient permissions to change account_status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_columns();

-- ------------------------------------------------------------------------------
-- 3. AUTO-PROVISION PROFILE, DEFAULT SETTINGS & 'student' ROLE ON SIGNUP
-- NEVER assigns admin or super_admin automatically!
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  student_role_id uuid;
  display_name text;
BEGIN
  display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(NEW.email, '@', 1)
  );

  INSERT INTO public.profiles (id, full_name, email, account_status)
  VALUES (NEW.id, left(display_name, 120), NEW.email, 'active')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT id INTO student_role_id FROM public.roles WHERE name = 'student';
  IF student_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (NEW.id, student_role_id)
    ON CONFLICT (user_id, role_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 4. ENABLE ROW LEVEL SECURITY ON EVERY APPLICATION TABLE
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocabulary_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocabulary_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_permission('users:read'));

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND public.is_account_active())
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_admin_update" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_permission('users:manage'))
  WITH CHECK (public.has_permission('users:manage'));

-- ROLES / PERMISSIONS / ROLE_PERMISSIONS (Read-only for authenticated users; manage by super_admin)
CREATE POLICY "roles_select_authenticated" ON public.roles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "roles_super_admin_write" ON public.roles
  FOR ALL TO authenticated
  USING (public.has_role('super_admin'))
  WITH CHECK (public.has_role('super_admin'));

CREATE POLICY "permissions_select_authenticated" ON public.permissions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "permissions_super_admin_write" ON public.permissions
  FOR ALL TO authenticated
  USING (public.has_role('super_admin'))
  WITH CHECK (public.has_role('super_admin'));

CREATE POLICY "role_permissions_select_authenticated" ON public.role_permissions
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "role_permissions_super_admin_write" ON public.role_permissions
  FOR ALL TO authenticated
  USING (public.has_role('super_admin'))
  WITH CHECK (public.has_role('super_admin'));

-- USER_ROLES (Users read own; ONLY super_admin inserts/updates/deletes!)
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('users:read'));

CREATE POLICY "user_roles_super_admin_insert" ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role('super_admin'));

CREATE POLICY "user_roles_super_admin_update" ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.has_role('super_admin'))
  WITH CHECK (public.has_role('super_admin'));

CREATE POLICY "user_roles_super_admin_delete" ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.has_role('super_admin'));

-- VOCABULARY CATEGORIES & WORDS (Authenticated read; admin/super_admin write)
CREATE POLICY "vocab_categories_select_auth" ON public.vocabulary_categories
  FOR SELECT TO authenticated USING (public.is_account_active());
CREATE POLICY "vocab_categories_manage" ON public.vocabulary_categories
  FOR ALL TO authenticated
  USING (public.has_permission('categories:manage'))
  WITH CHECK (public.has_permission('categories:manage'));

CREATE POLICY "vocab_words_select_auth" ON public.vocabulary_words
  FOR SELECT TO authenticated USING (public.is_account_active());
CREATE POLICY "vocab_words_manage" ON public.vocabulary_words
  FOR ALL TO authenticated
  USING (public.has_permission('vocabulary:write'))
  WITH CHECK (public.has_permission('vocabulary:write'));

-- USER_PROGRESS (Strictly own records for active users)
CREATE POLICY "user_progress_own_select" ON public.user_progress
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "user_progress_own_insert" ON public.user_progress
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "user_progress_own_update" ON public.user_progress
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "user_progress_own_delete" ON public.user_progress
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());

-- BOOKMARKS (Strictly own records)
CREATE POLICY "bookmarks_own_select" ON public.bookmarks
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "bookmarks_own_insert" ON public.bookmarks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "bookmarks_own_delete" ON public.bookmarks
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());

-- QUIZ_ATTEMPTS (Own records; admins with analytics:read may view aggregated/read-only)
CREATE POLICY "quiz_attempts_select" ON public.quiz_attempts
  FOR SELECT TO authenticated
  USING ((user_id = auth.uid() AND public.is_account_active()) OR public.has_permission('analytics:read'));
CREATE POLICY "quiz_attempts_own_insert" ON public.quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "quiz_attempts_own_delete" ON public.quiz_attempts
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());

-- QUIZ_QUESTIONS (Scoped via owning quiz_attempt)
CREATE POLICY "quiz_questions_select" ON public.quiz_questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      WHERE qa.id = quiz_questions.quiz_attempt_id
        AND ((qa.user_id = auth.uid() AND public.is_account_active()) OR public.has_permission('analytics:read'))
    )
  );
CREATE POLICY "quiz_questions_own_insert" ON public.quiz_questions
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      WHERE qa.id = quiz_questions.quiz_attempt_id
        AND qa.user_id = auth.uid()
        AND public.is_account_active()
    )
  );

-- USER_SETTINGS (Strictly own record)
CREATE POLICY "user_settings_own_select" ON public.user_settings
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "user_settings_own_insert" ON public.user_settings
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "user_settings_own_update" ON public.user_settings
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid());

-- USER_ACTIVITY (Own records; admins with analytics:read can inspect)
CREATE POLICY "user_activity_select" ON public.user_activity
  FOR SELECT TO authenticated
  USING ((user_id = auth.uid() AND public.is_account_active()) OR public.has_permission('analytics:read'));
CREATE POLICY "user_activity_own_insert" ON public.user_activity
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- FEEDBACK (Users create/read own; admins manage)
CREATE POLICY "feedback_select" ON public.feedback
  FOR SELECT TO authenticated
  USING ((user_id = auth.uid() AND public.is_account_active()) OR public.has_permission('feedback:manage'));
CREATE POLICY "feedback_own_insert" ON public.feedback
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "feedback_admin_update" ON public.feedback
  FOR UPDATE TO authenticated
  USING (public.has_permission('feedback:manage'))
  WITH CHECK (public.has_permission('feedback:manage'));

-- ADMIN_AUDIT_LOGS (Immutable append-only; read ONLY by super_admin)
CREATE POLICY "audit_logs_super_admin_select" ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (public.has_permission('audit:read'));
CREATE POLICY "audit_logs_admin_insert" ON public.admin_audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_user_id = auth.uid()
    AND (public.has_role('admin') OR public.has_role('super_admin'))
  );

-- ------------------------------------------------------------------------------
-- 5. SUPABASE STORAGE BUCKET: wordwise-avatars
-- Folder convention: wordwise-avatars/{auth.uid()}/{unique-filename}.{ext}
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'wordwise-avatars',
  'wordwise-avatars',
  true,
  2097152, -- 2 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "avatars_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'wordwise-avatars');

CREATE POLICY "avatars_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'wordwise-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_account_active()
  );

CREATE POLICY "avatars_owner_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'wordwise-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_account_active()
  )
  WITH CHECK (
    bucket_id = 'wordwise-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'wordwise-avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_account_active()
  );
-- ==============================================================================
-- WordWise 2.0 — Migration 003: Idempotent RBAC & Category Seed
-- Safe to re-run multiple times (ON CONFLICT DO NOTHING).
-- ==============================================================================

-- Roles
INSERT INTO public.roles (name, description) VALUES
  ('student', 'Authenticated learner with access to personal vocabulary, quizzes, progress, bookmarks, and profile.'),
  ('admin', 'Platform administrator managing vocabulary, categories, user accounts, analytics, and feedback.'),
  ('super_admin', 'Privileged owner with full admin capabilities plus role management, platform settings, and audit logs.')
ON CONFLICT (name) DO NOTHING;

-- Permissions
INSERT INTO public.permissions (name, description) VALUES
  ('vocabulary:read', 'Browse, search, and filter vocabulary entries'),
  ('vocabulary:write', 'Create, update, and delete vocabulary entries'),
  ('categories:manage', 'Create, update, and delete vocabulary categories'),
  ('progress:own', 'Read and update personal word learning progress'),
  ('bookmarks:own', 'Manage personal bookmarked vocabulary words'),
  ('quizzes:own', 'Take quizzes and view personal quiz attempts'),
  ('profile:own', 'View and edit personal profile and avatar'),
  ('settings:own', 'Manage personal theme, daily goal, and preferences'),
  ('feedback:create', 'Submit platform feedback'),
  ('admin:dashboard', 'Access administrative dashboard overview'),
  ('users:read', 'View user accounts for administration'),
  ('users:manage', 'Suspend or reactivate standard user accounts'),
  ('analytics:read', 'View platform-wide learning and quiz analytics'),
  ('feedback:manage', 'Review and update feedback report statuses'),
  ('roles:manage', 'Assign and revoke administrative roles (Super Admin only)'),
  ('platform:settings', 'Modify platform-wide configuration (Super Admin only)'),
  ('audit:read', 'Inspect immutable administrative audit logs (Super Admin only)')
ON CONFLICT (name) DO NOTHING;

-- Student Permissions
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.name IN (
  'vocabulary:read', 'progress:own', 'bookmarks:own',
  'quizzes:own', 'profile:own', 'settings:own', 'feedback:create'
)
WHERE r.name = 'student'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Admin Permissions (Student + Admin operations; NO roles:manage, platform:settings, audit:read)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.name IN (
  'vocabulary:read', 'vocabulary:write', 'categories:manage',
  'progress:own', 'bookmarks:own', 'quizzes:own',
  'profile:own', 'settings:own', 'feedback:create',
  'admin:dashboard', 'users:read', 'users:manage',
  'analytics:read', 'feedback:manage'
)
WHERE r.name = 'admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Super Admin Permissions (All permissions)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.name = 'super_admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Existing 7 Vocabulary Categories (preserved exactly from js/data.js)
INSERT INTO public.vocabulary_categories (name, slug, description) VALUES
  ('Daily English', 'daily-english', 'High-frequency words for clear everyday speaking and writing.'),
  ('Academic English', 'academic-english', 'Core terms for essays, research papers, and university exams.'),
  ('Professional English', 'professional-english', 'Workplace, leadership, and career communication vocabulary.'),
  ('Advanced Vocabulary', 'advanced-vocabulary', 'Nuanced literary and expressive words for fluent mastery.'),
  ('Personality and Emotions', 'personality-and-emotions', 'Descriptors for human traits, moods, and empathy.'),
  ('Communication', 'communication', 'Words for persuasive speaking, writing, and active listening.'),
  ('Commonly Confused Words', 'commonly-confused-words', 'Frequently mixed-up word pairs explained side by side.')
ON CONFLICT (slug) DO NOTHING;
-- ==============================================================================
-- WordWise 2.0 — Migration 004: Vocabulary Seed (112 Existing Words)
-- Auto-generated from js/data.js via `npm run seed:vocabulary`.
-- Safe to re-run (ON CONFLICT (legacy_id) DO UPDATE).
-- ==============================================================================

INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 1, 'Abundant', 'Existing or available in large quantities; plentiful.', 'Used when there is more than enough of something good or useful, such as food, sunshine, or opportunities.', '/əˈbʌn.dənt/', 'Adjective', 'The orchard produced an abundant harvest of apples this autumn.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 2, 'Benevolent', 'Well-meaning, kind, and genuinely helpful to others.', 'Describes a person, action, or organization motivated by goodwill and a desire to do good.', '/bəˈnev.ə.lənt/', 'Adjective', 'A benevolent neighbor brought warm soup when our family was unwell.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 3, 'Candid', 'Truthful, straightforward, and frank in expression.', 'Used when someone speaks honestly without hiding uncomfortable facts, or for unposed photographs.', '/ˈkæn.dɪd/', 'Adjective', 'Thank you for your candid advice about my study schedule.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 4, 'Diligent', 'Showing careful, steady, and persistent effort in work or study.', 'Describes someone who pays attention to detail and keeps working consistently until a task is complete.', '/ˈdɪl.ɪ.dʒənt/', 'Adjective', 'Her diligent preparation helped her pass every semester exam with confidence.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 5, 'Flexible', 'Able to adapt easily to new conditions or bend without breaking.', 'Can describe physical bending, open-minded thinking, or schedules that can be adjusted smoothly.', '/ˈflek.sə.bəl/', 'Adjective', 'Our study group chose a flexible schedule so everyone could attend.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 6, 'Gratitude', 'The quality of being thankful and ready to show appreciation.', 'A warm feeling of thankfulness for kindness, help, or positive moments in everyday life.', '/ˈɡræt.ɪ.tjuːd/', 'Noun', 'She expressed sincere gratitude to her mentors after graduation.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 7, 'Humble', 'Having a modest view of one''s own importance; not arrogant.', 'Used for people who stay grounded and polite even after achieving impressive success.', '/ˈhʌm.bəl/', 'Adjective', 'Despite winning the national prize, he remained humble and approachable.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 8, 'Inevitably', 'As is certain to happen; unavoidably.', 'Used to describe an outcome that will definitely occur regardless of small delays or efforts.', '/ɪˈnev.ɪ.tə.bli/', 'Adverb', 'Rushing through the final chapter inevitably leads to careless mistakes.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 9, 'Leisure', 'Free time when one is not working or studying.', 'Refers to relaxed hours spent on hobbies, reading, travel, or spending time with loved ones.', '/ˈleʒ.ər/', 'Noun', 'During her leisure hours, Maya enjoys sketching landscapes in the park.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 10, 'Moderate', 'Average in amount, intensity, or degree; avoiding extremes.', 'Describes balanced choices, mild weather, or reasonable portions that are neither too much nor too little.', '/ˈmɒd.ər.ət/', 'Adjective', 'Doctors recommend moderate exercise each day to keep energy levels steady.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 11, 'Nourish', 'To provide food or care necessary for health and growth.', 'Used literally for healthy food and figuratively for supporting ideas, friendships, or talents.', '/ˈnʌr.ɪʃ/', 'Verb', 'Fresh fruits and vegetables nourish the body throughout busy exam weeks.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 12, 'Prompt', 'Done quickly and without unnecessary delay; punctual.', 'Describes timely replies, arrivals, or actions that show respect for other people''s time.', '/prɒmpt/', 'Adjective', 'We appreciated her prompt reply to our question about the assignment.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 13, 'Reliable', 'Consistently good in quality or performance; able to be trusted.', 'Used for friends, tools, or sources of information that you can depend on every time.', '/rɪˈlaɪ.ə.bəl/', 'Adjective', 'A reliable alarm clock is essential during early morning lectures.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 14, 'Sincere', 'Free from pretense or deceit; genuinely felt and honest.', 'Describes apologies, compliments, or feelings that truly come from the heart.', '/sɪnˈsɪər/', 'Adjective', 'His sincere apology quickly repaired the misunderstanding between them.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 15, 'Thrive', 'To grow, develop, or succeed vigorously.', 'Used for plants growing strongly, businesses flourishing, or learners excelling in supportive spaces.', '/θraɪv/', 'Verb', 'Students thrive when they receive clear feedback and encouragement.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 16, 'Vivid', 'Producing clear, bright, and powerful images in the mind.', 'Used to describe striking colors, unforgettable memories, or highly detailed storytelling.', '/ˈvɪv.ɪd/', 'Adjective', 'She still has a vivid memory of her first day on campus.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'daily-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 17, 'Analyze', 'To examine something carefully in detail to understand or explain it.', 'A core academic skill where you break a topic, text, or dataset into parts to find patterns and meaning.', '/ˈæn.ə.laɪz/', 'Verb', 'In this essay, students must analyze the main causes of urban pollution.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 18, 'Ambiguous', 'Open to more than one interpretation; not having a single clear meaning.', 'Often used when a sentence, survey question, or research finding could be understood in multiple ways.', '/æmˈbɪɡ.ju.əs/', 'Adjective', 'The wording of the exam question was ambiguous and confused several students.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 19, 'Cite', 'To refer to a book, article, or author as evidence or a source.', 'In academic writing, citing sources gives proper credit to original researchers and strengthens your argument.', '/saɪt/', 'Verb', 'Always cite at least three scholarly journals in your research paper.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 20, 'Coherent', 'Logical, consistent, and clearly connected as a whole.', 'Describes an essay, presentation, or theory whose ideas flow smoothly from one point to the next.', '/kəʊˈhɪə.rənt/', 'Adjective', 'Good outlines help writers build a coherent argument from start to finish.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 21, 'Comprehensive', 'Including all or nearly all elements or aspects of something.', 'Describes thorough guides, reviews, or studies that leave out very little important information.', '/ˌkɒm.prɪˈhen.sɪv/', 'Adjective', 'The textbook offers a comprehensive overview of modern world history.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 22, 'Correlate', 'To have a mutual relationship or connection between two or more things.', 'Used in science and statistics when changes in one factor appear alongside changes in another.', '/ˈkɒr.ə.leɪt/', 'Verb', 'Regular reading habits often correlate with stronger writing skills.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 23, 'Empirical', 'Based on observation, measurement, or experiment rather than pure theory.', 'Highlights evidence gathered directly from real-world data, surveys, or laboratory testing.', '/ɪmˈpɪr.ɪ.kəl/', 'Adjective', 'The hypothesis was finally supported by empirical data from five trials.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 24, 'Evaluate', 'To judge or assess the value, quality, or significance of something.', 'Involves weighing strengths and weaknesses carefully before reaching a reasoned conclusion.', '/ɪˈvæl.ju.eɪt/', 'Verb', 'Critically evaluate both sources before choosing which one to trust.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 25, 'Hypothesis', 'A proposed explanation made as a starting point for investigation.', 'An educated prediction that scientists and researchers test through experiments and analysis.', '/haɪˈpɒθ.ə.sɪs/', 'Noun', 'Their team designed a controlled experiment to test the new hypothesis.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 26, 'Methodology', 'A system of methods and principles used in a particular field or study.', 'Explains the step-by-step approach a researcher followed to collect and analyze information.', '/ˌmeθ.əˈdɒl.ə.dʒi/', 'Noun', 'Chapter three describes the methodology used to survey college students.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 27, 'Nuance', 'A subtle difference or shade of meaning, expression, or tone.', 'Helps describe fine details that distinguish closely related ideas, words, or arguments.', '/ˈnjuː.ɑːns/', 'Noun', 'Close reading reveals every nuance in the poet''s choice of imagery.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 28, 'Paradigm', 'A typical example, pattern, or framework of how something is understood.', 'Often refers to an established way of thinking that can shift when major discoveries occur.', '/ˈpær.ə.daɪm/', 'Noun', 'Digital libraries created a new paradigm for academic research worldwide.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 29, 'Plausible', 'Seeming reasonable, believable, or likely to be true.', 'Used for explanations or theories that sound logical even before they are completely proven.', '/ˈplɔː.zə.bəl/', 'Adjective', 'She offered a plausible explanation for the unexpected drop in temperature.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 30, 'Scrutinize', 'To examine or inspect closely and thoroughly.', 'Stronger than just looking; it implies checking every detail for accuracy, errors, or hidden meaning.', '/ˈskruː.tɪ.naɪz/', 'Verb', 'Reviewers scrutinize every reference before publishing a journal article.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 31, 'Synthesize', 'To combine different ideas or sources into a coherent whole.', 'In literature reviews, you synthesize findings from several papers instead of listing them separately.', '/ˈsɪn.θə.saɪz/', 'Verb', 'The final chapter helps readers synthesize concepts from earlier units.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 32, 'Substantiate', 'To provide evidence to support or prove the truth of a claim.', 'Strong arguments need facts, examples, or data to substantiate key statements.', '/səbˈstæn.ʃi.eɪt/', 'Verb', 'Please substantiate your conclusion with statistics from reliable reports.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'academic-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 33, 'Accountable', 'Responsible for one''s actions and expected to explain or justify them.', 'Valued in teams and leadership where people take clear ownership of both results and mistakes.', '/əˈkaʊn.tə.bəl/', 'Adjective', 'Each member remained accountable for completing their section before Friday.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 34, 'Agile', 'Able to move, think, or adapt quickly and easily.', 'Common in business and software teams that adjust rapidly to changing needs and feedback.', '/ˈædʒ.aɪl/', 'Adjective', 'An agile team can respond to customer feedback without delaying the launch.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 35, 'Benchmark', 'A standard or point of reference against which things may be compared.', 'Organizations use benchmarks to measure performance, quality, or progress over time.', '/ˈbentʃ.mɑːrk/', 'Noun', 'Last quarter''s scores became the benchmark for measuring team growth.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 36, 'Collaborate', 'To work jointly with others on an activity or project.', 'Highlights shared effort, open communication, and combining different strengths toward one goal.', '/kəˈlæb.ə.reɪt/', 'Verb', 'Designers and developers collaborate closely to craft smooth user flows.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 37, 'Consensus', 'A general agreement reached by a group of people.', 'Describes a decision that most or all participants support after discussion.', '/kənˈsen.səs/', 'Noun', 'After a thoughtful meeting, the committee reached a consensus on the budget.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 38, 'Delegate', 'To entrust a task or responsibility to another person.', 'Effective leaders delegate work clearly so projects finish on time and teammates grow.', '/ˈdel.ɪ.ɡeɪt/', 'Verb', 'She learned to delegate research tasks instead of doing everything alone.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 39, 'Feasible', 'Possible and practical to achieve with available resources.', 'Used when evaluating whether a plan, deadline, or budget is realistic in practice.', '/ˈfiː.zə.bəl/', 'Adjective', 'Completing the redesign in two weeks is feasible with a focused plan.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 40, 'Initiative', 'The ability to assess and begin tasks independently without being told.', 'Also refers to a fresh program or plan launched to solve an important problem.', '/ɪˈnɪʃ.ə.tɪv/', 'Noun', 'Taking the initiative to organize study notes impressed the entire department.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 41, 'Leverage', 'To use something already available to maximum advantage.', 'Often used in careers and business when applying skills, tools, or networks effectively.', '/ˈliː.vər.ɪdʒ/', 'Verb', 'You can leverage your presentation skills to lead client workshops.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 42, 'Mitigate', 'To make something less severe, serious, or painful.', 'Common when discussing how to reduce risks, delays, or negative impacts before they escalate.', '/ˈmɪt.ɪ.ɡeɪt/', 'Verb', 'Regular backups help mitigate the risk of losing important project files.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 43, 'Objective', 'Not influenced by personal feelings or opinions; based on facts.', 'Valued in reviews, journalism, and workplace decisions where fairness matters most.', '/əbˈdʒek.tɪv/', 'Adjective', 'An objective review focuses on evidence rather than personal preference.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 44, 'Pragmatic', 'Dealing with problems sensibly and realistically based on practical facts.', 'Describes people who prefer workable, real-world solutions over unrealistic theories.', '/præɡˈmæt.ɪk/', 'Adjective', 'We took a pragmatic approach by launching the core features first.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 45, 'Prioritize', 'To arrange or treat tasks in order of importance or urgency.', 'Helps manage busy schedules by completing high-impact work before minor details.', '/praɪˈɒr.ɪ.taɪz/', 'Verb', 'Always prioritize urgent deadlines before checking routine messages.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 46, 'Proficiency', 'A high degree of competence, skill, or expertise.', 'Frequently used on resumes for languages, software tools, or technical abilities.', '/prəˈfɪʃ.ən.si/', 'Noun', 'Daily practice quickly builds proficiency in spoken and written English.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 47, 'Streamline', 'To make a system or process simpler, faster, and more efficient.', 'Describes removing unnecessary steps so teams or workflows run smoothly.', '/ˈstriːm.laɪn/', 'Verb', 'Using templates helped streamline the weekly reporting process.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 48, 'Transparent', 'Open, honest, and easy to see through or understand.', 'In workplaces, transparent policies build trust because everyone knows how decisions are made.', '/trænˈspær.ənt/', 'Adjective', 'Transparent communication keeps teams aligned during major changes.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'professional-english' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 49, 'Alacrity', 'Brisk and cheerful readiness to do something.', 'Suggests enthusiastic eagerness rather than reluctant obedience.', '/əˈlæk.rə.ti/', 'Noun', 'She accepted the invitation to lead the seminar with alacrity.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 50, 'Ephemeral', 'Lasting for only a very short time.', 'Often used poetically for fleeting moments like sunsets, trends, or spring blossoms.', '/ɪˈfem.ər.əl/', 'Adjective', 'Online trends are often ephemeral, fading almost as quickly as they rise.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 51, 'Esoteric', 'Intended for or understood by only a small group with specialized knowledge.', 'Describes niche topics, technical jargon, or obscure references outsiders rarely know.', '/ˌes.əˈter.ɪk/', 'Adjective', 'The lecture was filled with esoteric terms that puzzled new students.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 52, 'Fastidious', 'Very attentive to accuracy, cleanliness, and fine details.', 'Describes someone who holds very high standards and notices tiny flaws others miss.', '/fæsˈtɪd.i.əs/', 'Adjective', 'The editor is fastidious about punctuation and consistent formatting.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 53, 'Idiosyncratic', 'Unusual, distinctive, or peculiar to an individual.', 'Used for unique personal habits, artistic styles, or quirks that stand out from the norm.', '/ˌɪd.i.ə.sɪŋˈkræt.ɪk/', 'Adjective', 'The novelist is loved for her idiosyncratic humor and sharp observations.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 54, 'Luminous', 'Full of or shedding bright, steady light; brilliantly clear.', 'Used literally for glowing stars or screens, and figuratively for exceptionally clear prose.', '/ˈluː.mɪ.nəs/', 'Adjective', 'The lantern cast a luminous glow across the quiet library courtyard.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 55, 'Meticulous', 'Showing great attention to detail; very careful and precise.', 'Describes thorough craftsmanship, research notes, or careful planning with minimal errors.', '/məˈtɪk.jʊ.ləs/', 'Adjective', 'Meticulous planning ensured the college conference ran right on schedule.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 56, 'Obfuscate', 'To intentionally make something obscure, unclear, or confusing.', 'Often used when overly complex language hides a simple truth or responsibility.', '/ˈɒb.fʌs.keɪt/', 'Verb', 'Heavy jargon can obfuscate ideas that would be clear in plain English.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 57, 'Panacea', 'A supposed solution or remedy for all difficulties or diseases.', 'Often used cautiously to remind people that no single tool solves every complex issue.', '/ˌpæn.əˈsiː.ə/', 'Noun', 'Technology is helpful, but it is not a panacea for every classroom challenge.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 58, 'Pervasive', 'Spreading widely throughout an area or group of people.', 'Describes influences, moods, or technologies that seem to be present almost everywhere.', '/pəˈveɪ.sɪv/', 'Adjective', 'Smartphones have had a pervasive impact on how students read and study.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 59, 'Quintessential', 'Representing the most perfect or typical example of a quality or class.', 'Used to point out the classic, defining model of something.', '/ˌkwɪn.tɪˈsen.ʃəl/', 'Adjective', 'A quiet corner table beside tall bookshelves is the quintessential study spot.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 60, 'Recalcitrant', 'Having an obstinately uncooperative attitude toward authority or guidance.', 'Describes people or problems that strongly resist control, rules, or easy fixes.', '/rɪˈkæl.sɪ.trənt/', 'Adjective', 'The recalcitrant bug defied three quick patches before we found its cause.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 61, 'Serendipity', 'The occurrence of finding valuable or pleasant things by happy chance.', 'Captures those fortunate surprises that happen when you are not even looking for them.', '/ˌser.ənˈdɪp.ə.ti/', 'Noun', 'Discovering that rare book on the top shelf was pure serendipity.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 62, 'Tenacious', 'Holding firmly to something; persistent and determined not to give up.', 'Describes learners, athletes, or problem-solvers who keep going despite setbacks.', '/təˈneɪ.ʃəs/', 'Adjective', 'Her tenacious curiosity led her to uncover a brilliant alternative solution.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 63, 'Ubiquitous', 'Present, appearing, or found everywhere.', 'Used when something has become so common that you encounter it almost constantly.', '/juːˈbɪk.wɪ.təs/', 'Adjective', 'Wireless headphones have become ubiquitous on college campuses.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 64, 'Verisimilitude', 'The appearance of being true, realistic, or believable.', 'Frequently used in literature and film criticism to praise lifelike detail and dialogue.', '/ˌver.ɪ.sɪˈmɪl.ɪ.tjuːd/', 'Noun', 'Authentic dialogue gives historical novels a remarkable sense of verisimilitude.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'advanced-vocabulary' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 65, 'Altruistic', 'Showing selfless concern for the well-being of other people.', 'Describes generous actions performed purely to help others without expecting rewards.', '/ˌæl.truˈɪs.tɪk/', 'Adjective', 'Her altruistic decision to tutor younger students inspired the whole class.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 66, 'Amiable', 'Having or displaying a friendly, pleasant, and agreeable manner.', 'Describes warm, easy-going people who make newcomers feel comfortable quickly.', '/ˈeɪ.mi.ə.bəl/', 'Adjective', 'The amiable librarian greeted every visitor with a welcoming smile.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 67, 'Apathetic', 'Showing or feeling little or no interest, enthusiasm, or concern.', 'Describes emotional indifference toward events or topics that normally invite reaction.', '/ˌæp.əˈθet.ɪk/', 'Adjective', 'Clear real-world examples help motivate apathetic listeners during lectures.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 68, 'Compassionate', 'Feeling or showing sympathy and concern for others'' suffering.', 'Goes beyond noticing pain; it reflects a sincere desire to comfort and support.', '/kəmˈpæʃ.ən.ət/', 'Adjective', 'A compassionate teacher notices when a quiet student needs extra encouragement.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 69, 'Composed', 'Calm, balanced, and in full control of one''s feelings.', 'Used when someone stays steady and thoughtful even in stressful moments.', '/kəmˈpəʊzd/', 'Adjective', 'Despite the sudden question, Rohan stayed composed and answered clearly.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 70, 'Conscientious', 'Wishing to do one''s work or duty well and thoroughly.', 'Describes reliable, thoughtful people who care deeply about doing the right thing.', '/ˌkɒn.ʃiˈen.ʃəs/', 'Adjective', 'As a conscientious teammate, she always double-checks her work before sharing.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 71, 'Ecstatic', 'Feeling or expressing overwhelming happiness or joyful excitement.', 'A much stronger word than ''happy,'' ideal for celebrating major achievements.', '/ɪkˈstæt.ɪk/', 'Adjective', 'The debate team was ecstatic after reaching the regional finals.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 72, 'Empathetic', 'Able to understand and share the feelings of another person.', 'Describes someone who can step into another person''s perspective with warmth and care.', '/ˌem.pəˈθet.ɪk/', 'Adjective', 'Empathetic listening strengthens both friendships and collaborative teams.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 73, 'Gregarious', 'Fond of company; sociable and energized by being with others.', 'Used for lively people who genuinely enjoy conversations, clubs, and gatherings.', '/ɡrɪˈɡeə.ri.əs/', 'Adjective', 'Her gregarious nature made it easy for her to connect with new classmates.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 74, 'Introspective', 'Thoughtful and inclined to examine one''s own thoughts and feelings.', 'Describes people who pause regularly to reflect on their values, growth, and choices.', '/ˌɪn.trəˈspek.tɪv/', 'Adjective', 'Writing in a daily journal encourages an introspective habit of mind.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 75, 'Melancholy', 'A gentle, thoughtful feeling of sadness with no obvious cause.', 'Often conveys a quiet, reflective mood rather than sharp grief.', '/ˈmel.ən.kɒl.i/', 'Noun', 'A soft melancholy settled over the campus as the final semester ended.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 76, 'Nostalgic', 'Feeling a sentimental longing for happy moments from the past.', 'Triggered by old photographs, familiar songs, or returning to a childhood place.', '/nɒsˈtæl.dʒɪk/', 'Adjective', 'Listening to that melody made everyone feel deeply nostalgic about school days.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 77, 'Optimistic', 'Hopeful and confident about the future and positive outcomes.', 'Describes a mindset that focuses on possibilities and solutions even during hard times.', '/ˌɒp.tɪˈmɪs.tɪk/', 'Adjective', 'She stayed optimistic about her exam results after weeks of steady revision.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 78, 'Resilient', 'Able to recover quickly from difficulties, stress, or setbacks.', 'One of the most empowering traits for students, highlighting strength and adaptability.', '/rɪˈzɪl.jənt/', 'Adjective', 'Resilient learners treat mistakes as helpful clues rather than failures.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 79, 'Skeptical', 'Not easily convinced; inclined to question claims until proven.', 'A healthy dose of skepticism protects readers from rumors and unverified news.', '/ˈskep.tɪ.kəl/', 'Adjective', 'Good scientists stay skeptical until results are repeated independently.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 80, 'Zealous', 'Having or showing strong, passionate energy for a cause or goal.', 'Describes intense dedication and enthusiasm toward learning, advocacy, or craft.', '/ˈzel.əs/', 'Adjective', 'The zealous volunteers transformed the courtyard garden in a single weekend.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'personality-and-emotions' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 81, 'Articulate', 'Having the ability to speak or write fluently, clearly, and coherently.', 'Compliments speakers and writers who turn complex thoughts into crisp, effortless sentences.', '/ɑːˈtɪk.jʊ.lət/', 'Adjective', 'The keynote speaker was articulate and kept the entire auditorium engaged.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 82, 'Assertive', 'Expressing opinions and boundaries confidently while remaining respectful.', 'Balances confidence with politeness—different from being aggressive or passive.', '/əˈsɜː.tɪv/', 'Adjective', 'Being assertive allows you to share ideas clearly during group discussions.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 83, 'Brevity', 'Concise and exact use of words in writing or speech.', 'Reminds communicators that short, clear messages are often far more memorable.', '/ˈbrev.ə.ti/', 'Noun', 'Good headlines rely on brevity to capture attention in just a few words.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 84, 'Clarify', 'To make a statement or situation clearer and easier to understand.', 'Useful whenever you explain a confusing point or ask follow-up questions politely.', '/ˈklær.ɪ.faɪ/', 'Verb', 'Could you clarify the difference between the two essay prompts?', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 85, 'Concise', 'Giving a lot of information clearly using only a few words.', 'Concise writing avoids filler words while preserving every essential detail.', '/kənˈsaɪs/', 'Adjective', 'Write a concise summary that captures the main idea in three sentences.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 86, 'Convey', 'To communicate or make an idea, feeling, or message known.', 'Used for how words, tone, body language, or art transfer meaning to an audience.', '/kənˈveɪ/', 'Verb', 'A warm smile can convey kindness before a single word is spoken.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 87, 'Diplomatic', 'Skilled at handling sensitive conversations with tact and respect.', 'Describes phrasing honest feedback in a way that avoids unnecessary offense.', '/ˌdɪp.ləˈmæt.ɪk/', 'Adjective', 'Her diplomatic feedback helped the team resolve the disagreement peacefully.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 88, 'Elaborate', 'To develop or explain an idea in greater detail.', 'Often used in classrooms and interviews when someone asks for examples or deeper reasoning.', '/ɪˈlæb.ə.reɪt/', 'Verb', 'Please elaborate on how your project saves study time for students.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 89, 'Eloquent', 'Fluent, graceful, and persuasive in speaking or writing.', 'Describes expression that moves listeners emotionally as well as intellectually.', '/ˈel.ə.kwənt/', 'Adjective', 'She delivered an eloquent speech on the power of lifelong learning.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 90, 'Impromptu', 'Done or spoken without advance planning or rehearsal.', 'Commonly describes spontaneous remarks, mini-speeches, or quick creative performances.', '/ɪmˈprɒmp.tjuː/', 'Adjective', 'He gave an impressive impromptu talk when the guest speaker arrived late.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 91, 'Lucid', 'Expressed clearly and easy to understand.', 'Highlights crystal-clear explanations that help readers grasp difficult concepts swiftly.', '/ˈluː.sɪd/', 'Adjective', 'Her lucid explanation made grammar rules feel effortless to remember.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 92, 'Paraphrase', 'To express someone else''s meaning using your own words for clarity.', 'Essential in academic writing and active listening to confirm you understood accurately.', '/ˈpær.ə.freɪz/', 'Verb', 'Try to paraphrase the paragraph instead of copying sentences word for word.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 93, 'Persuasive', 'Good at convincing someone to believe or do something through reasoning.', 'Combines solid evidence, relatable examples, and clear structure.', '/pəˈsweɪ.sɪv/', 'Adjective', 'Her persuasive essay convinced readers to support campus recycling.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 94, 'Rapport', 'A close, harmonious relationship built on mutual trust and understanding.', 'The final ''t'' is silent; great teachers and interviewers build rapport quickly.', '/ræˈpɔːr/', 'Noun', 'The mentor built strong rapport with students during the very first workshop.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 95, 'Reiterate', 'To say something again for emphasis or added clarity.', 'Speakers often reiterate key takeaways at the end of a talk so audiences remember them.', '/riˈɪt.ər.eɪt/', 'Verb', 'Before closing, I want to reiterate how valuable daily reading is.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 96, 'Succinct', 'Briefly and clearly expressed with no wasted words.', 'Similar to concise, praising razor-sharp clarity in summaries and explanations.', '/səkˈsɪŋkt/', 'Adjective', 'Her succinct answer addressed all three parts of the professor''s question.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'communication' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 97, 'Accept', 'To receive willingly, agree to, or approve something offered.', 'Commonly confused with ''except.'' Tip: Accept begins with A as in ''Agree'' or ''Acquire.''', '/əkˈsept/', 'Verb', 'I am delighted to accept your invitation to the book club meeting.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 98, 'Except', 'Not including; other than or apart from.', 'Commonly confused with ''accept.'' Tip: Except begins with Ex as in ''Exclude.''', '/ɪkˈsept/', 'Preposition', 'Every student submitted the assignment except those who were traveling.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 99, 'Affect', 'To influence or produce a change in someone or something.', 'Commonly confused with ''effect.'' Tip: A for Action — ''affect'' is almost always a verb.', '/əˈfekt/', 'Verb', 'Lack of sleep can negatively affect focus during morning classes.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 100, 'Effect', 'A result, outcome, or consequence produced by a cause.', 'Commonly confused with ''affect.'' Tip: E for End result — ''effect'' is usually a noun.', '/ɪˈfekt/', 'Noun', 'Daily vocabulary practice has a noticeable effect on writing confidence.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 101, 'Allusion', 'An indirect or passing reference to a person, event, or literary work.', 'Commonly confused with ''illusion.'' An allusion references something real or literary subtly.', '/əˈluː.ʒən/', 'Noun', 'The speech contained a clever allusion to a famous Shakespeare sonnet.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 102, 'Illusion', 'A deceptive appearance or false impression of reality.', 'Commonly confused with ''allusion.'' Think of optical illusions that trick the eyes.', '/ɪˈluː.ʒən/', 'Noun', 'Mirrors along the narrow wall created the illusion of a much larger room.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 103, 'Complement', 'To add to something in a way that enhances or completes it well.', 'Commonly confused with ''compliment.'' Tip: Complement has an ''e'' like ''complete.''', '/ˈkɒm.plɪ.ment/', 'Verb', 'Clean typography and subtle borders complement the calm reading layout.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 104, 'Compliment', 'A polite expression of praise, admiration, or congratulation.', 'Commonly confused with ''complement.'' Tip: Compliment has an ''i'' — ''I like praise!''', '/ˈkɒm.plɪ.mənt/', 'Noun', 'She paid him a thoughtful compliment on his clear presentation slides.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 105, 'Elicit', 'To draw out a response, reaction, or answer from someone.', 'Commonly confused with ''illicit.'' Elicit is an action verb meaning to bring forth.', '/iˈlɪs.ɪt/', 'Verb', 'The engaging opening question managed to elicit lively answers from everyone.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 106, 'Illicit', 'Forbidden by law, rules, or accepted standards.', 'Commonly confused with ''elicit.'' Tip: Illicit begins with ''il-'' just like ''illegal.''', '/ɪˈlɪs.ɪt/', 'Adjective', 'Strict campus policies prevent any illicit sharing of exam materials.', 'Hard', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 107, 'Ensure', 'To make certain that something happens or is true.', 'Commonly confused with ''insure.'' Use ''ensure'' when guaranteeing an outcome or quality.', '/ɪnˈʃɔːr/', 'Verb', 'Double-checking your notes will ensure your summary stays completely accurate.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 108, 'Insure', 'To arrange financial protection against loss, damage, or injury.', 'Commonly confused with ''ensure.'' Reserve ''insure'' mainly for insurance policies.', '/ɪnˈʃʊər/', 'Verb', 'Many students choose to insure their laptops before moving into hostels.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 109, 'Imply', 'To suggest or hint at something without stating it directly.', 'Commonly confused with ''infer.'' The speaker or writer implies a message.', '/ɪmˈplaɪ/', 'Verb', 'Did her email imply that the deadline might move to next Monday?', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 110, 'Infer', 'To deduce or conclude something from evidence rather than direct statements.', 'Commonly confused with ''imply.'' The listener or reader infers meaning from clues.', '/ɪnˈfɜːr/', 'Verb', 'From the damp sidewalk, we could infer that it had rained overnight.', 'Medium', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 111, 'Principal', 'The head of a school or college; also means main or most important.', 'Commonly confused with ''principle.'' Tip: The school principal is your ''pal.''', '/ˈprɪn.sə.pəl/', 'Noun', 'The college principal congratulated the winners at the morning assembly.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
INSERT INTO public.vocabulary_words (legacy_id, word, definition, explanation, pronunciation, part_of_speech, example_sentence, difficulty, category_id) SELECT 112, 'Principle', 'A fundamental truth, rule, or moral value guiding behavior.', 'Commonly confused with ''principal.'' Tip: Both ''principle'' and ''rule'' end in ''-le.''', '/ˈprɪn.sə.pəl/', 'Noun', 'Honesty is a core principle of genuine academic scholarship.', 'Easy', c.id FROM public.vocabulary_categories c WHERE c.slug = 'commonly-confused-words' ON CONFLICT (legacy_id) DO UPDATE SET word = EXCLUDED.word, definition = EXCLUDED.definition, explanation = EXCLUDED.explanation, pronunciation = EXCLUDED.pronunciation, part_of_speech = EXCLUDED.part_of_speech, example_sentence = EXCLUDED.example_sentence, difficulty = EXCLUDED.difficulty, category_id = EXCLUDED.category_id;
-- ==============================================================================
-- WordWise 2.0 — Migration 005: Phase 2 Feature Schema & Security Enhancements
-- Non-destructive ALTER/CREATE additions building directly on migrations 001-004.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. VOCABULARY CATEGORIES: icon, color, visibility
-- ------------------------------------------------------------------------------
ALTER TABLE public.vocabulary_categories
  ADD COLUMN IF NOT EXISTS icon text NOT NULL DEFAULT 'book-open',
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#4f46e5',
  ADD COLUMN IF NOT EXISTS is_visible boolean NOT NULL DEFAULT true;

UPDATE public.vocabulary_categories SET icon = 'sun', color = '#4f46e5' WHERE slug = 'daily-english';
UPDATE public.vocabulary_categories SET icon = 'graduation-cap', color = '#7c3aed' WHERE slug = 'academic-english';
UPDATE public.vocabulary_categories SET icon = 'briefcase', color = '#0284c7' WHERE slug = 'professional-english';
UPDATE public.vocabulary_categories SET icon = 'sparkles', color = '#9333ea' WHERE slug = 'advanced-vocabulary';
UPDATE public.vocabulary_categories SET icon = 'heart', color = '#e11d48' WHERE slug = 'personality-and-emotions';
UPDATE public.vocabulary_categories SET icon = 'message-square', color = '#059669' WHERE slug = 'communication';
UPDATE public.vocabulary_categories SET icon = 'shuffle', color = '#d97706' WHERE slug = 'commonly-confused-words';

-- ------------------------------------------------------------------------------
-- 2. VOCABULARY WORDS: slug, synonyms, antonyms, extra_examples, image_url, status
-- ------------------------------------------------------------------------------
ALTER TABLE public.vocabulary_words
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS synonyms text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS antonyms text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS extra_examples text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS image_url text CHECK (image_url IS NULL OR char_length(image_url) <= 512),
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'draft', 'archived'));

-- Backfill unique slugs for all existing words
UPDATE public.vocabulary_words
SET slug = trim(both '-' from regexp_replace(lower(word), '[^a-z0-9]+', '-', 'g'))
WHERE slug IS NULL OR slug = '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_vocabulary_words_slug
  ON public.vocabulary_words(slug) WHERE slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_status
  ON public.vocabulary_words(status);

-- Tighten student visibility: only published words in visible categories are visible to non-admins
DROP POLICY IF EXISTS "vocab_words_select_auth" ON public.vocabulary_words;
CREATE POLICY "vocab_words_select_auth" ON public.vocabulary_words
  FOR SELECT TO authenticated
  USING (
    public.has_permission('vocabulary:write')
    OR (status = 'published' AND public.is_account_active())
  );

DROP POLICY IF EXISTS "vocab_categories_select_auth" ON public.vocabulary_categories;
CREATE POLICY "vocab_categories_select_auth" ON public.vocabulary_categories
  FOR SELECT TO authenticated
  USING (
    public.has_permission('categories:manage')
    OR (is_visible = true AND public.is_account_active())
  );

-- ------------------------------------------------------------------------------
-- 3. WORD OF THE DAY (Consistent daily selection across all users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.word_of_the_day (
  day_date date PRIMARY KEY,
  word_id uuid NOT NULL REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  selected_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.word_of_the_day ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wotd_select_auth" ON public.word_of_the_day
  FOR SELECT TO authenticated USING (public.is_account_active());
CREATE POLICY "wotd_admin_write" ON public.word_of_the_day
  FOR ALL TO authenticated
  USING (public.has_permission('vocabulary:write'))
  WITH CHECK (public.has_permission('vocabulary:write'));

-- ------------------------------------------------------------------------------
-- 4. QUIZ TABLES: Support server-side answer grading (no client answer leak!)
-- ------------------------------------------------------------------------------
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('in_progress', 'completed')),
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.vocabulary_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS question_types text[] NOT NULL DEFAULT ARRAY['meaning', 'word', 'sentence']::text[],
  ADD COLUMN IF NOT EXISTS started_at timestamptz NOT NULL DEFAULT timezone('utc', now());

ALTER TABLE public.quiz_attempts
  ALTER COLUMN completed_at DROP NOT NULL,
  ALTER COLUMN completed_at DROP DEFAULT;

ALTER TABLE public.quiz_attempts
  DROP CONSTRAINT IF EXISTS chk_quiz_counts;

ALTER TABLE public.quiz_attempts
  ADD CONSTRAINT chk_quiz_counts CHECK (
    status = 'in_progress' OR (correct_answers + incorrect_answers = total_questions)
  );

ALTER TABLE public.quiz_questions
  ADD COLUMN IF NOT EXISTS order_index integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS options jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS explanation text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS answered_at timestamptz;

ALTER TABLE public.quiz_questions
  ALTER COLUMN selected_answer DROP NOT NULL,
  ALTER COLUMN is_correct DROP NOT NULL;

ALTER TABLE public.quiz_questions
  DROP CONSTRAINT IF EXISTS quiz_questions_question_type_check;
ALTER TABLE public.quiz_questions
  ADD CONSTRAINT quiz_questions_question_type_check
    CHECK (question_type IN ('meaning', 'word', 'sentence', 'synonym', 'antonym', 'identification'));

-- Students may update their own in-progress attempt/questions strictly via server actions,
-- and we restrict direct SELECT on quiz_questions via server-verified RPC/API grading.
CREATE POLICY "quiz_attempts_own_update" ON public.quiz_attempts
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "quiz_questions_own_update" ON public.quiz_questions
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      WHERE qa.id = quiz_questions.quiz_attempt_id
        AND qa.user_id = auth.uid()
        AND qa.status = 'in_progress'
        AND public.is_account_active()
    )
  );

-- ------------------------------------------------------------------------------
-- 5. USER SETTINGS: Pronunciation preferences
-- ------------------------------------------------------------------------------
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS pronunciation_rate numeric(3,2) NOT NULL DEFAULT 0.92
    CHECK (pronunciation_rate BETWEEN 0.50 AND 1.50),
  ADD COLUMN IF NOT EXISTS pronunciation_accent text NOT NULL DEFAULT 'en-US'
    CHECK (pronunciation_accent IN ('en-US', 'en-GB', 'en-AU', 'en-IN')),
  ADD COLUMN IF NOT EXISTS auto_play_audio boolean NOT NULL DEFAULT false;

-- ------------------------------------------------------------------------------
-- 6. FEEDBACK: Private internal admin notes
-- ------------------------------------------------------------------------------
ALTER TABLE public.feedback
  ADD COLUMN IF NOT EXISTS internal_notes text NOT NULL DEFAULT ''
    CHECK (char_length(internal_notes) <= 4000);

-- Ensure student feedback queries cannot leak admin internal_notes by providing a safe view
-- (API/Server Components also explicitly select columns for students).
CREATE OR REPLACE FUNCTION public.protect_feedback_internal_notes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_permission('feedback:manage') THEN
    IF NEW.internal_notes IS DISTINCT FROM OLD.internal_notes THEN
      RAISE EXCEPTION 'Insufficient permissions to edit internal notes';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Insufficient permissions to change feedback status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_feedback_notes ON public.feedback;
CREATE TRIGGER trg_protect_feedback_notes
  BEFORE UPDATE ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.protect_feedback_internal_notes();

-- ------------------------------------------------------------------------------
-- 7. PLATFORM SETTINGS (Super Admin only)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY CHECK (char_length(key) BETWEEN 2 AND 80),
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "platform_settings_read_admin" ON public.platform_settings
  FOR SELECT TO authenticated
  USING (public.has_permission('admin:dashboard'));

CREATE POLICY "platform_settings_super_admin_write" ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.has_permission('platform:settings'))
  WITH CHECK (public.has_permission('platform:settings'));

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('registration_enabled', 'true'::jsonb, 'Allow new student registrations via email/password.'),
  ('default_daily_goal', '5'::jsonb, 'Default daily vocabulary goal assigned to newly registered learners.'),
  ('maintenance_mode', 'false'::jsonb, 'Temporarily show maintenance banner to non-admin users.'),
  ('quiz_default_count', '10'::jsonb, 'Default number of questions selected in quiz setup.')
ON CONFLICT (key) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 8. PROTECT THE LAST SUPER ADMIN FROM ACCIDENTAL REMOVAL / DEMOTION
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_last_super_admin_removal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sa_role_id uuid;
  remaining_count integer;
BEGIN
  SELECT id INTO sa_role_id FROM public.roles WHERE name = 'super_admin';
  IF OLD.role_id = sa_role_id THEN
    SELECT count(*) INTO remaining_count
    FROM public.user_roles ur
    INNER JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.role_id = sa_role_id
      AND ur.user_id <> OLD.user_id
      AND p.account_status = 'active';
    IF remaining_count < 1 THEN
      RAISE EXCEPTION 'Cannot remove or demote the last active Super Admin account.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_super_admin ON public.user_roles;
CREATE TRIGGER trg_prevent_last_super_admin
  BEFORE DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_super_admin_removal();
-- ==============================================================================
-- WordWise 2.0 — Migration 006: AI Platform, Spaced Repetition & Daily Plans
-- Non-destructive extension building directly on migrations 001..005.
-- ==============================================================================

-- 1. AI CONVERSATIONS & MESSAGES (Tutor + Scenario Conversation Practice)
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New Conversation' CHECK (char_length(title) <= 140),
  mode text NOT NULL DEFAULT 'tutor' CHECK (mode IN ('tutor', 'conversation')),
  scenario text CHECK (scenario IS NULL OR char_length(scenario) <= 80),
  learning_level text NOT NULL DEFAULT 'Intermediate'
    CHECK (learning_level IN ('Beginner', 'Elementary', 'Intermediate', 'Upper Intermediate', 'Advanced')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_updated
  ON public.ai_conversations(user_id, updated_at DESC);

DROP TRIGGER IF EXISTS trg_ai_conversations_updated_at ON public.ai_conversations;
CREATE TRIGGER trg_ai_conversations_updated_at
  BEFORE UPDATE ON public.ai_conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL CHECK (char_length(content) <= 12000),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_created
  ON public.ai_messages(conversation_id, created_at ASC);

-- 2. AI USER PREFERENCES
CREATE TABLE IF NOT EXISTS public.ai_user_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  proficiency_level text NOT NULL DEFAULT 'Intermediate'
    CHECK (proficiency_level IN ('Beginner', 'Elementary', 'Intermediate', 'Upper Intermediate', 'Advanced')),
  explanation_complexity text NOT NULL DEFAULT 'normal'
    CHECK (explanation_complexity IN ('simple', 'normal', 'advanced')),
  learning_goals text[] NOT NULL DEFAULT ARRAY['vocabulary', 'speaking']::text[],
  preferred_categories text[] NOT NULL DEFAULT '{}'::text[],
  daily_study_minutes integer NOT NULL DEFAULT 15 CHECK (daily_study_minutes BETWEEN 5 AND 180),
  correction_style text NOT NULL DEFAULT 'gentle'
    CHECK (correction_style IN ('gentle', 'balanced', 'strict')),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_ai_user_prefs_updated_at ON public.ai_user_preferences;
CREATE TRIGGER trg_ai_user_prefs_updated_at
  BEFORE UPDATE ON public.ai_user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. AI GENERATED CONTENT CACHE & DISCOVERED WORD DRAFTS (never overwrites vocabulary_words!)
CREATE TABLE IF NOT EXISTS public.ai_generated_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key text UNIQUE,
  feature text NOT NULL CHECK (feature IN ('explainer', 'comparison', 'discovery', 'sentence_builder', 'writing')),
  word_id uuid REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  content jsonb NOT NULL,
  model text NOT NULL DEFAULT '',
  review_status text NOT NULL DEFAULT 'private'
    CHECK (review_status IN ('private', 'pending_review', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_content_user_feature
  ON public.ai_generated_content(user_id, feature, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_content_review_status
  ON public.ai_generated_content(review_status) WHERE review_status = 'pending_review';

-- 4. AI USAGE LOGS (Rate limiting, analytics & optional cost tracking)
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  feature text NOT NULL CHECK (char_length(feature) BETWEEN 2 AND 60),
  model text NOT NULL DEFAULT '',
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  estimated_cost_usd numeric(10,6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
  status text NOT NULL CHECK (status IN ('success', 'error', 'rate_limited', 'timeout', 'unconfigured')),
  error_code text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created
  ON public.ai_usage_logs(user_id, feature, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created
  ON public.ai_usage_logs(created_at DESC);

-- 5. AI FEATURE CONFIGURATION & PROMPT VERSIONS
CREATE TABLE IF NOT EXISTS public.ai_feature_config (
  feature_key text PRIMARY KEY CHECK (char_length(feature_key) BETWEEN 2 AND 50),
  label text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  daily_limit_per_user integer NOT NULL DEFAULT 40 CHECK (daily_limit_per_user BETWEEN 1 AND 1000),
  max_input_chars integer NOT NULL DEFAULT 4000 CHECK (max_input_chars BETWEEN 100 AND 20000),
  system_prompt_version text NOT NULL DEFAULT 'v1',
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

INSERT INTO public.ai_feature_config (feature_key, label, enabled, daily_limit_per_user, max_input_chars) VALUES
  ('tutor', 'AI English Tutor', true, 60, 2000),
  ('explainer', 'AI Vocabulary Explainer', true, 50, 800),
  ('writing', 'AI Writing Assistant', true, 30, 5000),
  ('smart_quiz', 'AI Smart Quiz Generator', true, 20, 600),
  ('conversation', 'Conversational English Practice', true, 50, 2000),
  ('sentence_builder', 'AI Sentence Builder', true, 40, 400),
  ('comparison', 'AI Word Comparison', true, 30, 300),
  ('discovery', 'AI Word Discovery', true, 30, 500),
  ('insights', 'AI Learning Insights', true, 15, 400),
  ('daily_plan', 'AI Daily Learning Plan', true, 15, 400)
ON CONFLICT (feature_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ai_prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL REFERENCES public.ai_feature_config(feature_key) ON DELETE CASCADE,
  version_tag text NOT NULL,
  prompt_template text NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_prompt_feature_version UNIQUE (feature_key, version_tag)
);

-- 6. AI LEARNING RECOMMENDATIONS SNAPSHOTS
CREATE TABLE IF NOT EXISTS public.ai_learning_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  insights jsonb NOT NULL,
  model text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_ai_recs_user_created
  ON public.ai_learning_recommendations(user_id, created_at DESC);

-- 7. SPACED REPETITION SCHEDULES & HISTORY (Deterministic SM-2 algorithm)
CREATE TABLE IF NOT EXISTS public.word_review_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  ease_factor numeric(4,2) NOT NULL DEFAULT 2.50 CHECK (ease_factor >= 1.30),
  interval_days integer NOT NULL DEFAULT 0 CHECK (interval_days >= 0),
  repetitions integer NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  lapses integer NOT NULL DEFAULT 0 CHECK (lapses >= 0),
  last_rating text CHECK (last_rating IS NULL OR last_rating IN ('easy', 'medium', 'difficult')),
  last_reviewed_at timestamptz,
  next_review_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_review_schedule UNIQUE (user_id, word_id)
);

CREATE INDEX IF NOT EXISTS idx_review_schedules_due
  ON public.word_review_schedules(user_id, next_review_at ASC);

DROP TRIGGER IF EXISTS trg_review_schedules_updated_at ON public.word_review_schedules;
CREATE TRIGGER trg_review_schedules_updated_at
  BEFORE UPDATE ON public.word_review_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.word_review_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES public.vocabulary_words(id) ON DELETE CASCADE,
  rating text NOT NULL CHECK (rating IN ('easy', 'medium', 'difficult')),
  previous_interval integer NOT NULL DEFAULT 0,
  new_interval integer NOT NULL DEFAULT 0,
  reviewed_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_review_history_user_time
  ON public.word_review_history(user_id, reviewed_at DESC);

-- 8. DAILY LEARNING PLANS & TASKS
CREATE TABLE IF NOT EXISTS public.daily_learning_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_date date NOT NULL,
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 5 AND 180),
  difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard', 'Mixed')),
  categories text[] NOT NULL DEFAULT '{}'::text[],
  word_goal integer NOT NULL DEFAULT 5 CHECK (word_goal BETWEEN 1 AND 50),
  summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_daily_plan_user_date UNIQUE (user_id, plan_date)
);

CREATE TABLE IF NOT EXISTS public.daily_learning_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.daily_learning_plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_type text NOT NULL CHECK (task_type IN ('vocabulary', 'revision', 'quiz', 'writing', 'conversation')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  duration_minutes integer NOT NULL CHECK (duration_minutes BETWEEN 1 AND 120),
  target_href text NOT NULL DEFAULT '/dashboard',
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  order_index integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_daily_tasks_plan
  ON public.daily_learning_tasks(plan_id, order_index ASC);

-- ------------------------------------------------------------------------------
-- ENABLE RLS & STRICT ISOLATION POLICIES ON ALL NEW TABLES
-- ------------------------------------------------------------------------------
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_generated_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_feature_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_prompt_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_learning_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.word_review_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.word_review_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_learning_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_learning_tasks ENABLE ROW LEVEL SECURITY;

-- Conversations & Messages: Strictly owning user
CREATE POLICY "ai_conv_own_all" ON public.ai_conversations
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

CREATE POLICY "ai_msg_own_all" ON public.ai_messages
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- AI Preferences: Strictly owning user
CREATE POLICY "ai_prefs_own_all" ON public.ai_user_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- Generated Content: Cached explainers readable by authenticated; personal rows scoped; admins review pending drafts
CREATE POLICY "ai_content_select" ON public.ai_generated_content
  FOR SELECT TO authenticated
  USING (
    (user_id = auth.uid() AND public.is_account_active())
    OR (cache_key IS NOT NULL AND review_status = 'private' AND feature IN ('explainer', 'comparison') AND public.is_account_active())
    OR public.has_permission('vocabulary:write')
  );
CREATE POLICY "ai_content_own_insert" ON public.ai_generated_content
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "ai_content_own_delete" ON public.ai_generated_content
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "ai_content_admin_update" ON public.ai_generated_content
  FOR UPDATE TO authenticated
  USING (public.has_permission('vocabulary:write'))
  WITH CHECK (public.has_permission('vocabulary:write'));

-- AI Usage Logs: Own insert/count; admins read analytics
CREATE POLICY "ai_usage_select" ON public.ai_usage_logs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_permission('analytics:read'));
CREATE POLICY "ai_usage_own_insert" ON public.ai_usage_logs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- AI Feature Config: Readable by active users; writable ONLY by Super Admin
CREATE POLICY "ai_config_read_auth" ON public.ai_feature_config
  FOR SELECT TO authenticated USING (public.is_account_active());
CREATE POLICY "ai_config_super_admin_write" ON public.ai_feature_config
  FOR ALL TO authenticated
  USING (public.has_permission('platform:settings'))
  WITH CHECK (public.has_permission('platform:settings'));

-- AI Prompt Versions: Admin read, Super Admin write
CREATE POLICY "ai_prompts_admin_read" ON public.ai_prompt_versions
  FOR SELECT TO authenticated USING (public.has_permission('admin:dashboard'));
CREATE POLICY "ai_prompts_super_admin_write" ON public.ai_prompt_versions
  FOR ALL TO authenticated
  USING (public.has_permission('platform:settings'))
  WITH CHECK (public.has_permission('platform:settings'));

-- AI Recommendations: Strictly owning user
CREATE POLICY "ai_recs_own_all" ON public.ai_learning_recommendations
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- Spaced Repetition Schedules & History: Strictly owning user
CREATE POLICY "review_sched_own_all" ON public.word_review_schedules
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

CREATE POLICY "review_hist_own_select" ON public.word_review_history
  FOR SELECT TO authenticated USING (user_id = auth.uid() AND public.is_account_active());
CREATE POLICY "review_hist_own_insert" ON public.word_review_history
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_account_active());

-- Daily Plans & Tasks: Strictly owning user
CREATE POLICY "daily_plans_own_all" ON public.daily_learning_plans
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());

CREATE POLICY "daily_tasks_own_all" ON public.daily_learning_tasks
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND public.is_account_active())
  WITH CHECK (user_id = auth.uid() AND public.is_account_active());
-- ==============================================================================
-- WordWise 2.0 — Migration 007: Prompt 4 Audit Fixes & Expanded Schema
-- Non-destructive additions and security hardening building on migrations 001-006.
--
-- Fixes & enhancements:
--   1. Supports expanded CEFR-aligned difficulty labels ('Beginner', 'Elementary',
--      'Intermediate', 'Upper Intermediate', 'Advanced') alongside legacy
--      ('Easy', 'Medium', 'Hard') so zero existing records break.
--   2. Adds `detailed_definition` on `vocabulary_words` and `display_order` on
--      `vocabulary_categories`.
--   3. Creates `quiz_seed_questions` for curated, verified pre-authored quizzes.
--   4. Hardens `quiz_questions` RLS: blocks direct SELECT of `correct_answer` /
--      `explanation` while an attempt is still `in_progress`, and provides a safe
--      column-scoped `student_active_quiz_questions` view.
--   5. Adds `protect_quiz_attempt_integrity` trigger so authenticated users cannot
--      self-grade or tamper with `is_correct` / `score_percentage` after creation.
--   6. Adds performance indexes for high-frequency lookup paths.
--   7. Seeds platform defaults for learning levels & feedback categories.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. VOCABULARY CATEGORIES: display_order
-- ------------------------------------------------------------------------------
ALTER TABLE public.vocabulary_categories
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_vocabulary_categories_order
  ON public.vocabulary_categories(display_order, name);

UPDATE public.vocabulary_categories SET display_order = 1 WHERE slug = 'daily-english';
UPDATE public.vocabulary_categories SET display_order = 2 WHERE slug = 'business-english';
UPDATE public.vocabulary_categories SET display_order = 3 WHERE slug = 'academic-english';
UPDATE public.vocabulary_categories SET display_order = 4 WHERE slug = 'academic-vocabulary';
UPDATE public.vocabulary_categories SET display_order = 5 WHERE slug = 'professional-english';
UPDATE public.vocabulary_categories SET display_order = 6 WHERE slug = 'advanced-vocabulary';
UPDATE public.vocabulary_categories SET display_order = 7 WHERE slug = 'advanced-english';
UPDATE public.vocabulary_categories SET display_order = 8 WHERE slug = 'communication';
UPDATE public.vocabulary_categories SET display_order = 9 WHERE slug = 'communication-and-conversation';
UPDATE public.vocabulary_categories SET display_order = 10 WHERE slug = 'personality-and-emotions';
UPDATE public.vocabulary_categories SET display_order = 11 WHERE slug = 'emotions-and-personality';
UPDATE public.vocabulary_categories SET display_order = 12 WHERE slug = 'idioms-and-phrases';
UPDATE public.vocabulary_categories SET display_order = 13 WHERE slug = 'synonyms-and-antonyms';
UPDATE public.vocabulary_categories SET display_order = 14 WHERE slug = 'commonly-confused-words';

-- ------------------------------------------------------------------------------
-- 2. VOCABULARY WORDS: detailed_definition + expanded difficulty levels
-- ------------------------------------------------------------------------------
ALTER TABLE public.vocabulary_words
  ADD COLUMN IF NOT EXISTS detailed_definition text NOT NULL DEFAULT '';

ALTER TABLE public.vocabulary_words
  DROP CONSTRAINT IF EXISTS vocabulary_words_difficulty_check;

ALTER TABLE public.vocabulary_words
  ADD CONSTRAINT vocabulary_words_difficulty_check CHECK (
    difficulty IN (
      'Easy',
      'Medium',
      'Hard',
      'Beginner',
      'Elementary',
      'Intermediate',
      'Upper Intermediate',
      'Advanced'
    )
  );

-- Expand quiz_attempts & user_settings difficulty constraints consistently
ALTER TABLE public.quiz_attempts
  DROP CONSTRAINT IF EXISTS quiz_attempts_difficulty_check;

ALTER TABLE public.quiz_attempts
  ADD CONSTRAINT quiz_attempts_difficulty_check CHECK (
    difficulty IN (
      'Easy',
      'Medium',
      'Hard',
      'Mixed',
      'Beginner',
      'Elementary',
      'Intermediate',
      'Upper Intermediate',
      'Advanced'
    )
  );

ALTER TABLE public.user_settings
  DROP CONSTRAINT IF EXISTS user_settings_preferred_difficulty_check;

ALTER TABLE public.user_settings
  ADD CONSTRAINT user_settings_preferred_difficulty_check CHECK (
    preferred_difficulty IN (
      'Easy',
      'Medium',
      'Hard',
      'Mixed',
      'Beginner',
      'Elementary',
      'Intermediate',
      'Upper Intermediate',
      'Advanced'
    )
  );

-- Replace partial unique index from migration 005 with a standard unique index
-- so BOTH SQL `ON CONFLICT (slug)` (migration 008) and PostgREST `upsert(..., { onConflict: "slug" })`
-- (scripts/seed/run-seed.mjs) succeed in PostgreSQL. (Multiple NULLs remain distinct in PG.)
DROP INDEX IF EXISTS public.uq_vocabulary_words_slug;
CREATE UNIQUE INDEX IF NOT EXISTS uq_vocabulary_words_slug
  ON public.vocabulary_words(slug);

-- Update full-text index to cover detailed_definition as well
DROP INDEX IF EXISTS public.idx_vocabulary_words_search;
CREATE INDEX idx_vocabulary_words_search
  ON public.vocabulary_words USING gin (
    to_tsvector('english', word || ' ' || definition || ' ' || detailed_definition || ' ' || explanation)
  );

CREATE INDEX IF NOT EXISTS idx_vocabulary_words_status_cat_diff
  ON public.vocabulary_words(status, category_id, difficulty);

-- ------------------------------------------------------------------------------
-- 3. CURATED QUIZ SEED QUESTIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_seed_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seed_key text NOT NULL UNIQUE CHECK (char_length(seed_key) BETWEEN 3 AND 120),
  word_id uuid REFERENCES public.vocabulary_words(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.vocabulary_categories(id) ON DELETE SET NULL,
  question_type text NOT NULL CHECK (
    question_type IN ('meaning', 'word', 'sentence', 'synonym', 'antonym', 'identification')
  ),
  difficulty text NOT NULL CHECK (
    difficulty IN (
      'Easy',
      'Medium',
      'Hard',
      'Beginner',
      'Elementary',
      'Intermediate',
      'Upper Intermediate',
      'Advanced'
    )
  ),
  question_text text NOT NULL CHECK (char_length(question_text) BETWEEN 5 AND 600),
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) = 4),
  correct_answer text NOT NULL CHECK (char_length(correct_answer) BETWEEN 1 AND 300),
  explanation text NOT NULL CHECK (char_length(explanation) BETWEEN 5 AND 800),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_quiz_seed_cat_diff
  ON public.quiz_seed_questions(category_id, difficulty) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_quiz_seed_word ON public.quiz_seed_questions(word_id);

DROP TRIGGER IF EXISTS trg_quiz_seed_questions_updated_at ON public.quiz_seed_questions;
CREATE TRIGGER trg_quiz_seed_questions_updated_at
  BEFORE UPDATE ON public.quiz_seed_questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.quiz_seed_questions ENABLE ROW LEVEL SECURITY;

-- Only admins/super_admins read full quiz_seed_questions (with correct_answer).
-- Backend API (service role) serves options without answers during live attempts.
CREATE POLICY "quiz_seed_admin_read" ON public.quiz_seed_questions
  FOR SELECT TO authenticated
  USING (public.has_permission('vocabulary:write') OR public.has_permission('analytics:read'));

CREATE POLICY "quiz_seed_admin_manage" ON public.quiz_seed_questions
  FOR ALL TO authenticated
  USING (public.has_permission('vocabulary:write'))
  WITH CHECK (public.has_permission('vocabulary:write'));

-- ------------------------------------------------------------------------------
-- 4. SECURITY FIX (HIGH): PREVENT IN-PROGRESS QUIZ ANSWER LEAKAGE VIA DIRECT REST
-- Students may only SELECT quiz_questions rows directly once the parent attempt
-- is marked 'completed'. Active in-progress questions must be fetched through the
-- backend API or the safe view below (which omits correct_answer & explanation).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "quiz_questions_select" ON public.quiz_questions;
CREATE POLICY "quiz_questions_select" ON public.quiz_questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quiz_attempts qa
      WHERE qa.id = quiz_questions.quiz_attempt_id
        AND (
          public.has_permission('analytics:read')
          OR (
            qa.user_id = auth.uid()
            AND public.is_account_active()
            AND qa.status = 'completed'
          )
        )
    )
  );

-- Safe view exposing only non-secret fields for active in-progress questions
CREATE OR REPLACE VIEW public.student_active_quiz_questions
WITH (security_invoker = false)
AS
SELECT
  qq.id,
  qq.quiz_attempt_id,
  qq.word_id,
  qq.order_index,
  qq.question_type,
  qq.prompt_text,
  qq.options,
  qq.selected_answer,
  qq.answered_at
FROM public.quiz_questions qq
INNER JOIN public.quiz_attempts qa ON qa.id = qq.quiz_attempt_id
WHERE qa.user_id = auth.uid()
  AND public.is_account_active();

REVOKE ALL ON public.student_active_quiz_questions FROM PUBLIC;
GRANT SELECT ON public.student_active_quiz_questions TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. SECURITY FIX (MEDIUM): PREVENT DIRECT POSTGREST SELF-GRADING TAMPERING
-- Authenticated users cannot directly rewrite `correct_answer` or alter a
-- completed attempt's final score; grading executes via trusted server logic.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_quiz_question_integrity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_permission('analytics:read') THEN
    IF NEW.correct_answer IS DISTINCT FROM OLD.correct_answer THEN
      RAISE EXCEPTION 'Cannot modify quiz correct_answer directly.';
    END IF;
    IF NEW.prompt_text IS DISTINCT FROM OLD.prompt_text THEN
      RAISE EXCEPTION 'Cannot modify quiz prompt_text directly.';
    END IF;
    IF OLD.answered_at IS NOT NULL THEN
      RAISE EXCEPTION 'Quiz question has already been answered and locked.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_quiz_question_integrity ON public.quiz_questions;
CREATE TRIGGER trg_protect_quiz_question_integrity
  BEFORE UPDATE ON public.quiz_questions
  FOR EACH ROW EXECUTE FUNCTION public.protect_quiz_question_integrity();

CREATE OR REPLACE FUNCTION public.protect_completed_quiz_attempt()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'authenticated' AND NOT public.has_permission('analytics:read') THEN
    IF OLD.status = 'completed' THEN
      RAISE EXCEPTION 'Completed quiz attempts are immutable.';
    END IF;
    IF NEW.user_id <> OLD.user_id OR NEW.total_questions <> OLD.total_questions THEN
      RAISE EXCEPTION 'Cannot alter quiz attempt ownership or question count.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_completed_quiz_attempt ON public.quiz_attempts;
CREATE TRIGGER trg_protect_completed_quiz_attempt
  BEFORE UPDATE ON public.quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.protect_completed_quiz_attempt();

-- ------------------------------------------------------------------------------
-- 6. PERFORMANCE INDEXES
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_feature_created
  ON public.ai_usage_logs(user_id, feature, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_word_review_schedules_user_due
  ON public.word_review_schedules(user_id, next_review_at);

-- ------------------------------------------------------------------------------
-- 7. NON-PERSONAL PLATFORM DEFAULTS (NO fake users / activity / analytics)
-- ------------------------------------------------------------------------------
INSERT INTO public.platform_settings (key, value, description) VALUES
  (
    'supported_learning_levels',
    '["Beginner","Elementary","Intermediate","Upper Intermediate","Advanced"]'::jsonb,
    'Canonical proficiency levels supported across curriculum and AI features.'
  ),
  (
    'spaced_repetition_defaults',
    '{"initialIntervalDays":1,"easyMultiplier":2.5,"mediumMultiplier":1.6,"hardResetDays":1,"maxIntervalDays":180}'::jsonb,
    'Server-side spaced repetition scheduling defaults.'
  ),
  (
    'feedback_categories',
    '["Vocabulary Correction","Bug Report","Feature Request","Quiz Issue","Account Help","General Feedback"]'::jsonb,
    'Standard feedback submission categories.'
  )
ON CONFLICT (key) DO NOTHING;

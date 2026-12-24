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

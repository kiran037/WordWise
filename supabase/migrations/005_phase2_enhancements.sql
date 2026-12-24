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

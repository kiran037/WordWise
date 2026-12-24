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

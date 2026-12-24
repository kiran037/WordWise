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

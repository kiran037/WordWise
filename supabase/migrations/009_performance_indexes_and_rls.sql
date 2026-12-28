-- =============================================================================
-- Migration 009: Performance Indexes, Duplicate Cleanup & RLS initPlan Tuning
-- Generated from verified live schema; strictly preserves security semantics.
-- Non-destructive: NO tables dropped, NO data modified, NO policies loosened.
-- =============================================================================

BEGIN;

-- 1. Drop verified duplicate indexes (reduces write amplification & RAM)
DROP INDEX IF EXISTS public.idx_ai_usage_user_created;
DROP INDEX IF EXISTS public.idx_review_schedules_due;

-- 2. Composite index eliminating Sort on published vocabulary pagination (ORDER BY word)
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_status_word
  ON public.vocabulary_words (status, word);

-- 3. Covering indexes for all 14 previously unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_user_progress_word_id ON public.user_progress (word_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_word_id ON public.bookmarks (word_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_category_id ON public.quiz_attempts (category_id);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user_id ON public.ai_messages (user_id);
CREATE INDEX IF NOT EXISTS idx_daily_learning_tasks_user_id ON public.daily_learning_tasks (user_id);
CREATE INDEX IF NOT EXISTS idx_word_review_schedules_word_id ON public.word_review_schedules (word_id);
CREATE INDEX IF NOT EXISTS idx_word_review_history_word_id ON public.word_review_history (word_id);
CREATE INDEX IF NOT EXISTS idx_vocabulary_words_created_by ON public.vocabulary_words (created_by);
CREATE INDEX IF NOT EXISTS idx_user_roles_assigned_by ON public.user_roles (assigned_by);
CREATE INDEX IF NOT EXISTS idx_word_of_the_day_word_id ON public.word_of_the_day (word_id);
CREATE INDEX IF NOT EXISTS idx_ai_generated_content_word_id ON public.ai_generated_content (word_id);
CREATE INDEX IF NOT EXISTS idx_ai_prompt_versions_created_by ON public.ai_prompt_versions (created_by);
CREATE INDEX IF NOT EXISTS idx_ai_feature_config_updated_by ON public.ai_feature_config (updated_by);
CREATE INDEX IF NOT EXISTS idx_platform_settings_updated_by ON public.platform_settings (updated_by);

-- 4. Upgrade 39 RLS policies from per-row auth.uid() to cached initPlan (SELECT auth.uid())

DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.admin_audit_logs;
CREATE POLICY "audit_logs_admin_insert" ON public.admin_audit_logs FOR INSERT TO authenticated WITH CHECK (((actor_user_id = (SELECT auth.uid())) AND (has_role('admin'::text) OR has_role('super_admin'::text))));
DROP POLICY IF EXISTS "ai_conv_own_all" ON public.ai_conversations;
CREATE POLICY "ai_conv_own_all" ON public.ai_conversations FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_content_own_delete" ON public.ai_generated_content;
CREATE POLICY "ai_content_own_delete" ON public.ai_generated_content FOR DELETE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_content_own_insert" ON public.ai_generated_content;
CREATE POLICY "ai_content_own_insert" ON public.ai_generated_content FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_content_select" ON public.ai_generated_content;
CREATE POLICY "ai_content_select" ON public.ai_generated_content FOR SELECT TO authenticated USING ((((user_id = (SELECT auth.uid())) AND is_account_active()) OR ((cache_key IS NOT NULL) AND (review_status = 'private'::text) AND (feature = ANY (ARRAY['explainer'::text, 'comparison'::text])) AND is_account_active()) OR has_permission('vocabulary:write'::text)));
DROP POLICY IF EXISTS "ai_recs_own_all" ON public.ai_learning_recommendations;
CREATE POLICY "ai_recs_own_all" ON public.ai_learning_recommendations FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_msg_own_all" ON public.ai_messages;
CREATE POLICY "ai_msg_own_all" ON public.ai_messages FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_usage_own_insert" ON public.ai_usage_logs;
CREATE POLICY "ai_usage_own_insert" ON public.ai_usage_logs FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "ai_usage_select" ON public.ai_usage_logs;
CREATE POLICY "ai_usage_select" ON public.ai_usage_logs FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) OR has_permission('analytics:read'::text)));
DROP POLICY IF EXISTS "ai_prefs_own_all" ON public.ai_user_preferences;
CREATE POLICY "ai_prefs_own_all" ON public.ai_user_preferences FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "bookmarks_own_delete" ON public.bookmarks;
CREATE POLICY "bookmarks_own_delete" ON public.bookmarks FOR DELETE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "bookmarks_own_insert" ON public.bookmarks;
CREATE POLICY "bookmarks_own_insert" ON public.bookmarks FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "bookmarks_own_select" ON public.bookmarks;
CREATE POLICY "bookmarks_own_select" ON public.bookmarks FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "daily_plans_own_all" ON public.daily_learning_plans;
CREATE POLICY "daily_plans_own_all" ON public.daily_learning_plans FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "daily_tasks_own_all" ON public.daily_learning_tasks;
CREATE POLICY "daily_tasks_own_all" ON public.daily_learning_tasks FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "feedback_own_insert" ON public.feedback;
CREATE POLICY "feedback_own_insert" ON public.feedback FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "feedback_select" ON public.feedback;
CREATE POLICY "feedback_select" ON public.feedback FOR SELECT TO authenticated USING ((((user_id = (SELECT auth.uid())) AND is_account_active()) OR has_permission('feedback:manage'::text)));
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles FOR SELECT TO authenticated USING (((id = (SELECT auth.uid())) OR has_permission('users:read'::text)));
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (((id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK ((id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "quiz_attempts_own_delete" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_own_delete" ON public.quiz_attempts FOR DELETE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "quiz_attempts_own_insert" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_own_insert" ON public.quiz_attempts FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "quiz_attempts_own_update" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_own_update" ON public.quiz_attempts FOR UPDATE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK ((user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "quiz_attempts_select" ON public.quiz_attempts;
CREATE POLICY "quiz_attempts_select" ON public.quiz_attempts FOR SELECT TO authenticated USING ((((user_id = (SELECT auth.uid())) AND is_account_active()) OR has_permission('analytics:read'::text)));
DROP POLICY IF EXISTS "quiz_questions_own_insert" ON public.quiz_questions;
CREATE POLICY "quiz_questions_own_insert" ON public.quiz_questions FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM quiz_attempts qa
  WHERE ((qa.id = quiz_questions.quiz_attempt_id) AND (qa.user_id = (SELECT auth.uid())) AND is_account_active()))));
DROP POLICY IF EXISTS "quiz_questions_own_update" ON public.quiz_questions;
CREATE POLICY "quiz_questions_own_update" ON public.quiz_questions FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM quiz_attempts qa
  WHERE ((qa.id = quiz_questions.quiz_attempt_id) AND (qa.user_id = (SELECT auth.uid())) AND (qa.status = 'in_progress'::text) AND is_account_active()))));
DROP POLICY IF EXISTS "quiz_questions_select" ON public.quiz_questions;
CREATE POLICY "quiz_questions_select" ON public.quiz_questions FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM quiz_attempts qa
  WHERE ((qa.id = quiz_questions.quiz_attempt_id) AND (has_permission('analytics:read'::text) OR ((qa.user_id = (SELECT auth.uid())) AND is_account_active() AND (qa.status = 'completed'::text)))))));
DROP POLICY IF EXISTS "user_activity_own_insert" ON public.user_activity;
CREATE POLICY "user_activity_own_insert" ON public.user_activity FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_activity_select" ON public.user_activity;
CREATE POLICY "user_activity_select" ON public.user_activity FOR SELECT TO authenticated USING ((((user_id = (SELECT auth.uid())) AND is_account_active()) OR has_permission('analytics:read'::text)));
DROP POLICY IF EXISTS "user_progress_own_delete" ON public.user_progress;
CREATE POLICY "user_progress_own_delete" ON public.user_progress FOR DELETE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_progress_own_insert" ON public.user_progress;
CREATE POLICY "user_progress_own_insert" ON public.user_progress FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_progress_own_select" ON public.user_progress;
CREATE POLICY "user_progress_own_select" ON public.user_progress FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_progress_own_update" ON public.user_progress;
CREATE POLICY "user_progress_own_update" ON public.user_progress FOR UPDATE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK ((user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) OR has_permission('users:read'::text)));
DROP POLICY IF EXISTS "user_settings_own_insert" ON public.user_settings;
CREATE POLICY "user_settings_own_insert" ON public.user_settings FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_settings_own_select" ON public.user_settings;
CREATE POLICY "user_settings_own_select" ON public.user_settings FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "user_settings_own_update" ON public.user_settings;
CREATE POLICY "user_settings_own_update" ON public.user_settings FOR UPDATE TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK ((user_id = (SELECT auth.uid())));
DROP POLICY IF EXISTS "review_hist_own_insert" ON public.word_review_history;
CREATE POLICY "review_hist_own_insert" ON public.word_review_history FOR INSERT TO authenticated WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "review_hist_own_select" ON public.word_review_history;
CREATE POLICY "review_hist_own_select" ON public.word_review_history FOR SELECT TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active()));
DROP POLICY IF EXISTS "review_sched_own_all" ON public.word_review_schedules;
CREATE POLICY "review_sched_own_all" ON public.word_review_schedules FOR ALL TO authenticated USING (((user_id = (SELECT auth.uid())) AND is_account_active())) WITH CHECK (((user_id = (SELECT auth.uid())) AND is_account_active()));

COMMIT;

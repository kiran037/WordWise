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

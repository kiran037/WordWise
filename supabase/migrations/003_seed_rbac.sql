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

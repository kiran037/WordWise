export const SITE_CONFIG = {
  name: "WordWise",
  title: "WordWise — English Vocabulary Learning Platform",
  description:
    "A refined English vocabulary learning platform with curated dictionaries, spaced repetition, server-graded quizzes, and AI coaching.",
  institution: "English Learning Studio",
  wordCount: 546,
  categoryCount: 10,
  avatarBucket: "wordwise-avatars",
  avatarMaxBytes: 2 * 1024 * 1024, // 2 MB
  avatarAllowedMimeTypes: ["image/jpeg", "image/png", "image/webp"] as const
} as const;

export const ROUTES = {
  home: "/",
  login: "/login",
  register: "/register",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  authCallback: "/auth/callback",
  dashboard: "/dashboard",
  vocabulary: "/vocabulary",
  quizzes: "/quizzes",
  progress: "/progress",
  bookmarks: "/bookmarks",
  profile: "/profile",
  settings: "/settings",
  admin: {
    overview: "/admin",
    users: "/admin/users",
    roles: "/admin/roles",
    vocabulary: "/admin/vocabulary",
    categories: "/admin/categories",
    analytics: "/admin/analytics",
    feedback: "/admin/feedback",
    auditLogs: "/admin/audit-logs",
    settings: "/admin/settings"
  }
} as const;

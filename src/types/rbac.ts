/**
 * WordWise 2.0 — Core RBAC Types & Canonical Permission Matrix
 * Mirrors supabase/migrations/003_seed_rbac.sql.
 *
 * Note: 'guest' is an unauthenticated visitor state and never has a database row.
 */

export type RoleName = "guest" | "student" | "admin" | "super_admin";
export type DatabaseRoleName = Exclude<RoleName, "guest">;

export type PermissionName =
  | "vocabulary:read"
  | "vocabulary:write"
  | "categories:manage"
  | "progress:own"
  | "bookmarks:own"
  | "quizzes:own"
  | "profile:own"
  | "settings:own"
  | "feedback:create"
  | "admin:dashboard"
  | "users:read"
  | "users:manage"
  | "analytics:read"
  | "feedback:manage"
  | "roles:manage"
  | "platform:settings"
  | "audit:read";

export const ROLE_PERMISSIONS: Record<RoleName, readonly PermissionName[]> = {
  guest: [],
  student: [
    "vocabulary:read",
    "progress:own",
    "bookmarks:own",
    "quizzes:own",
    "profile:own",
    "settings:own",
    "feedback:create"
  ],
  admin: [
    "vocabulary:read",
    "vocabulary:write",
    "categories:manage",
    "progress:own",
    "bookmarks:own",
    "quizzes:own",
    "profile:own",
    "settings:own",
    "feedback:create",
    "admin:dashboard",
    "users:read",
    "users:manage",
    "analytics:read",
    "feedback:manage"
  ],
  super_admin: [
    "vocabulary:read",
    "vocabulary:write",
    "categories:manage",
    "progress:own",
    "bookmarks:own",
    "quizzes:own",
    "profile:own",
    "settings:own",
    "feedback:create",
    "admin:dashboard",
    "users:read",
    "users:manage",
    "analytics:read",
    "feedback:manage",
    "roles:manage",
    "platform:settings",
    "audit:read"
  ]
};

export interface AuthContext {
  userId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  accountStatus: "active" | "suspended" | "pending";
  roles: DatabaseRoleName[];
  permissions: PermissionName[];
}

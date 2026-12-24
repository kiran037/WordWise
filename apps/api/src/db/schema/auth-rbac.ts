import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

/**
 * NOTE: Supabase Auth owns `auth.users`. We intentionally do NOT recreate `auth.users`
 * in Drizzle so Supabase Auth remains the single source of truth for credentials.
 */

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(), // References auth.users(id) ON DELETE CASCADE in SQL migration 001
    fullName: text("full_name").notNull().default(""),
    email: text("email").notNull().unique(),
    avatarUrl: text("avatar_url"),
    accountStatus: text("account_status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_profiles_email").on(t.email),
    index("idx_profiles_status").on(t.accountStatus)
  ]
);

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(), // 'student' | 'admin' | 'super_admin'
  description: text("description").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const permissions = pgTable("permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default("")
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" })
  },
  (t) => [
    uniqueIndex("uq_role_permission").on(t.roleId, t.permissionId),
    index("idx_role_permissions_role").on(t.roleId),
    index("idx_role_permissions_perm").on(t.permissionId)
  ]
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    assignedBy: uuid("assigned_by"), // References auth.users(id) ON DELETE SET NULL
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_user_role").on(t.userId, t.roleId),
    index("idx_user_roles_user").on(t.userId),
    index("idx_user_roles_role").on(t.roleId)
  ]
);

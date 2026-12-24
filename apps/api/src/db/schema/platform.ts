import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid
} from "drizzle-orm/pg-core";

export const userSettings = pgTable("user_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique(), // References auth.users(id) ON DELETE CASCADE
  theme: text("theme").notNull().default("light"),
  dailyGoal: integer("daily_goal").notNull().default(5),
  preferredDifficulty: text("preferred_difficulty").notNull().default("Mixed"),
  pronunciationRate: numeric("pronunciation_rate", { precision: 3, scale: 2 })
    .notNull()
    .default("0.92"),
  pronunciationAccent: text("pronunciation_accent").notNull().default("en-US"),
  autoPlayAudio: boolean("auto_play_audio").notNull().default(false),
  notificationPreferences: jsonb("notification_preferences")
    .$type<{ daily_reminder: boolean; quiz_summary: boolean }>()
    .notNull()
    .default({ daily_reminder: false, quiz_summary: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const userActivity = pgTable(
  "user_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    activityType: text("activity_type").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_user_activity_user_created").on(t.userId, t.createdAt)]
);

export const feedback = pgTable(
  "feedback",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id"), // References auth.users(id) ON DELETE SET NULL
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    internalNotes: text("internal_notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_feedback_status_created").on(t.status, t.createdAt),
    index("idx_feedback_user").on(t.userId)
  ]
);

export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id"), // References auth.users(id) ON DELETE SET NULL
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_audit_logs_actor_created").on(t.actorUserId, t.createdAt),
    index("idx_audit_logs_target").on(t.targetType, t.targetId)
  ]
);

export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull().default({}),
  description: text("description").notNull().default(""),
  updatedBy: uuid("updated_by"), // References auth.users(id) ON DELETE SET NULL
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

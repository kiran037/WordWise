import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";
import { vocabularyWords } from "./vocabulary.js";

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    title: text("title").notNull().default("New Conversation"),
    mode: text("mode").notNull().default("tutor"),
    scenario: text("scenario"),
    learningLevel: text("learning_level").notNull().default("Intermediate"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_ai_conversations_user_updated").on(t.userId, t.updatedAt)]
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    role: text("role").notNull(),
    content: text("content").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_ai_messages_conv_created").on(t.conversationId, t.createdAt)]
);

export const aiUserPreferences = pgTable("ai_user_preferences", {
  userId: uuid("user_id").primaryKey(), // References auth.users(id) ON DELETE CASCADE
  proficiencyLevel: text("proficiency_level").notNull().default("Intermediate"),
  explanationComplexity: text("explanation_complexity").notNull().default("normal"),
  learningGoals: text("learning_goals")
    .array()
    .notNull()
    .default(sql`ARRAY['vocabulary','speaking']::text[]`),
  preferredCategories: text("preferred_categories")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  dailyStudyMinutes: integer("daily_study_minutes").notNull().default(15),
  correctionStyle: text("correction_style").notNull().default("gentle"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const aiGeneratedContent = pgTable(
  "ai_generated_content",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cacheKey: text("cache_key").unique(),
    feature: text("feature").notNull(),
    wordId: uuid("word_id").references(() => vocabularyWords.id, { onDelete: "cascade" }),
    userId: uuid("user_id"), // References auth.users(id) ON DELETE CASCADE
    content: jsonb("content").notNull(),
    model: text("model").notNull().default(""),
    reviewStatus: text("review_status").notNull().default("private"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_ai_content_user_feature").on(t.userId, t.feature, t.createdAt)]
);

export const aiUsageLogs = pgTable(
  "ai_usage_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id"), // References auth.users(id) ON DELETE SET NULL
    feature: text("feature").notNull(),
    model: text("model").notNull().default(""),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    estimatedCostUsd: numeric("estimated_cost_usd", { precision: 10, scale: 6 })
      .notNull()
      .default("0"),
    status: text("status").notNull(),
    errorCode: text("error_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_ai_usage_user_created").on(t.userId, t.feature, t.createdAt),
    index("idx_ai_usage_created").on(t.createdAt),
    index("idx_ai_usage_user_feature_created").on(t.userId, t.feature, t.createdAt)
  ]
);

export const aiFeatureConfig = pgTable("ai_feature_config", {
  featureKey: text("feature_key").primaryKey(),
  label: text("label").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  dailyLimitPerUser: integer("daily_limit_per_user").notNull().default(40),
  maxInputChars: integer("max_input_chars").notNull().default(4000),
  systemPromptVersion: text("system_prompt_version").notNull().default("v1"),
  updatedBy: uuid("updated_by"), // References auth.users(id) ON DELETE SET NULL
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
});

export const aiPromptVersions = pgTable("ai_prompt_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  featureKey: text("feature_key")
    .notNull()
    .references(() => aiFeatureConfig.featureKey, { onDelete: "cascade" }),
  versionTag: text("version_tag").notNull(),
  promptTemplate: text("prompt_template").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  createdBy: uuid("created_by"), // References auth.users(id) ON DELETE SET NULL
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const aiLearningRecommendations = pgTable(
  "ai_learning_recommendations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    insights: jsonb("insights").notNull(),
    model: text("model").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_ai_recs_user_created").on(t.userId, t.createdAt)]
);

export const wordReviewSchedules = pgTable(
  "word_review_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    wordId: uuid("word_id")
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: "cascade" }),
    easeFactor: numeric("ease_factor", { precision: 4, scale: 2 }).notNull().default("2.50"),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitions: integer("repetitions").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    lastRating: text("last_rating"),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_review_schedule").on(t.userId, t.wordId),
    index("idx_review_schedules_due").on(t.userId, t.nextReviewAt),
    index("idx_word_review_schedules_user_due").on(t.userId, t.nextReviewAt)
  ]
);

export const wordReviewHistory = pgTable(
  "word_review_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    wordId: uuid("word_id")
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: "cascade" }),
    rating: text("rating").notNull(),
    previousInterval: integer("previous_interval").notNull().default(0),
    newInterval: integer("new_interval").notNull().default(0),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_review_history_user_time").on(t.userId, t.reviewedAt)]
);

export const dailyLearningPlans = pgTable(
  "daily_learning_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    planDate: date("plan_date").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    difficulty: text("difficulty").notNull(),
    categories: text("categories")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    wordGoal: integer("word_goal").notNull().default(5),
    summary: text("summary").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [uniqueIndex("uq_daily_plan_user_date").on(t.userId, t.planDate)]
);

export const dailyLearningTasks = pgTable(
  "daily_learning_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => dailyLearningPlans.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    taskType: text("task_type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    durationMinutes: integer("duration_minutes").notNull(),
    targetHref: text("target_href").notNull().default("/dashboard"),
    isCompleted: boolean("is_completed").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    orderIndex: integer("order_index").notNull().default(0)
  },
  (t) => [index("idx_daily_tasks_plan").on(t.planId, t.orderIndex)]
);

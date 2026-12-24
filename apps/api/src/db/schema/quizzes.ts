import { sql } from "drizzle-orm";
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
import { vocabularyCategories, vocabularyWords } from "./vocabulary.js";

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    quizType: text("quiz_type").notNull().default("standard"),
    difficulty: text("difficulty").notNull(),
    categoryId: uuid("category_id").references(() => vocabularyCategories.id, {
      onDelete: "set null"
    }),
    questionTypes: text("question_types")
      .array()
      .notNull()
      .default(sql`ARRAY['meaning','word','sentence']::text[]`),
    status: text("status").notNull().default("completed"),
    totalQuestions: integer("total_questions").notNull(),
    correctAnswers: integer("correct_answers").notNull(),
    incorrectAnswers: integer("incorrect_answers").notNull(),
    scorePercentage: numeric("score_percentage", { precision: 5, scale: 2 }).notNull(),
    timeTaken: integer("time_taken").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true })
  },
  (t) => [index("idx_quiz_attempts_user_completed").on(t.userId, t.completedAt)]
);

export const quizQuestions = pgTable(
  "quiz_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quizAttemptId: uuid("quiz_attempt_id")
      .notNull()
      .references(() => quizAttempts.id, { onDelete: "cascade" }),
    wordId: uuid("word_id").references(() => vocabularyWords.id, { onDelete: "set null" }),
    orderIndex: integer("order_index").notNull().default(0),
    questionType: text("question_type").notNull(),
    promptText: text("prompt_text").notNull(),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    selectedAnswer: text("selected_answer"),
    correctAnswer: text("correct_answer").notNull(),
    explanation: text("explanation").notNull().default(""),
    isCorrect: boolean("is_correct"),
    answeredAt: timestamp("answered_at", { withTimezone: true })
  },
  (t) => [
    index("idx_quiz_questions_attempt").on(t.quizAttemptId),
    index("idx_quiz_questions_word").on(t.wordId)
  ]
);

export const quizSeedQuestions = pgTable(
  "quiz_seed_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seedKey: text("seed_key").notNull().unique(),
    wordId: uuid("word_id").references(() => vocabularyWords.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => vocabularyCategories.id, {
      onDelete: "set null"
    }),
    questionType: text("question_type").notNull(),
    difficulty: text("difficulty").notNull(),
    questionText: text("question_text").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    correctAnswer: text("correct_answer").notNull(),
    explanation: text("explanation").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    index("idx_quiz_seed_cat_diff").on(t.categoryId, t.difficulty),
    index("idx_quiz_seed_word").on(t.wordId)
  ]
);

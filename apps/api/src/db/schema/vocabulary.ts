import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from "drizzle-orm/pg-core";

export const vocabularyCategories = pgTable(
  "vocabulary_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    icon: text("icon").notNull().default("book-open"),
    color: text("color").notNull().default("#4f46e5"),
    displayOrder: integer("display_order").notNull().default(0),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [index("idx_vocabulary_categories_order").on(t.displayOrder, t.name)]
);

export const vocabularyWords = pgTable(
  "vocabulary_words",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legacyId: integer("legacy_id").unique(),
    word: text("word").notNull(),
    slug: text("slug"),
    definition: text("definition").notNull(),
    detailedDefinition: text("detailed_definition").notNull().default(""),
    explanation: text("explanation").notNull().default(""),
    pronunciation: text("pronunciation").notNull().default(""),
    partOfSpeech: text("part_of_speech").notNull(),
    exampleSentence: text("example_sentence").notNull(),
    extraExamples: text("extra_examples")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    synonyms: text("synonyms")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    antonyms: text("antonyms")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    imageUrl: text("image_url"),
    difficulty: text("difficulty").notNull(),
    status: text("status").notNull().default("published"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => vocabularyCategories.id, { onDelete: "restrict" }),
    createdBy: uuid("created_by"), // References auth.users(id) ON DELETE SET NULL
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_vocabulary_words_slug").on(t.slug),
    index("idx_vocabulary_words_category").on(t.categoryId),
    index("idx_vocabulary_words_difficulty").on(t.difficulty),
    index("idx_vocabulary_words_status").on(t.status),
    index("idx_vocabulary_words_status_cat_diff").on(t.status, t.categoryId, t.difficulty)
  ]
);

export const wordOfTheDay = pgTable("word_of_the_day", {
  dayDate: date("day_date").primaryKey(),
  wordId: uuid("word_id")
    .notNull()
    .references(() => vocabularyWords.id, { onDelete: "cascade" }),
  selectedAt: timestamp("selected_at", { withTimezone: true }).notNull().defaultNow()
});

export const userProgress = pgTable(
  "user_progress",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    wordId: uuid("word_id")
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: "cascade" }),
    isLearned: boolean("is_learned").notNull().default(false),
    timesReviewed: integer("times_reviewed").notNull().default(0),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_user_progress").on(t.userId, t.wordId),
    index("idx_user_progress_user").on(t.userId)
  ]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(), // References auth.users(id) ON DELETE CASCADE
    wordId: uuid("word_id")
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => [
    uniqueIndex("uq_user_bookmark").on(t.userId, t.wordId),
    index("idx_bookmarks_user").on(t.userId)
  ]
);

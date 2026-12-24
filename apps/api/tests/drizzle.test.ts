import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTableColumns, getTableName, isTable } from "drizzle-orm";
import { closeDb, getDb, isDrizzleConfigured } from "../src/db/client.ts";
import * as schema from "../src/db/schema/index.ts";

const EXPECTED_TABLES = [
  "profiles",
  "roles",
  "permissions",
  "role_permissions",
  "user_roles",
  "vocabulary_categories",
  "vocabulary_words",
  "word_of_the_day",
  "user_progress",
  "bookmarks",
  "quiz_attempts",
  "quiz_questions",
  "quiz_seed_questions",
  "user_settings",
  "user_activity",
  "feedback",
  "admin_audit_logs",
  "platform_settings",
  "ai_conversations",
  "ai_messages",
  "ai_user_preferences",
  "ai_generated_content",
  "ai_usage_logs",
  "ai_feature_config",
  "ai_prompt_versions",
  "ai_learning_recommendations",
  "word_review_schedules",
  "word_review_history",
  "daily_learning_plans",
  "daily_learning_tasks"
].sort();

describe("Drizzle ORM schema & safety tests (offline)", () => {
  it("covers all 30/30 tables from SQL migrations 001–007 without duplicates", () => {
    const drizzleTables = Object.values(schema)
      .filter((v) => isTable(v))
      .map((t) => getTableName(t))
      .sort();

    assert.equal(drizzleTables.length, EXPECTED_TABLES.length);
    assert.deepEqual(drizzleTables, EXPECTED_TABLES);
  });

  it("never recreates Supabase Auth tables (`auth.users`) in Drizzle schema", () => {
    const names = Object.values(schema)
      .filter((v) => isTable(v))
      .map((t) => getTableName(t));
    assert.equal(names.includes("users"), false);
  });

  it("preserves exact critical column names matching migrations 001–007", () => {
    const vocabCols = Object.values(getTableColumns(schema.vocabularyWords)).map((c) => c.name);
    for (const col of [
      "legacy_id", "word", "slug", "definition", "detailed_definition",
      "explanation", "pronunciation", "part_of_speech", "example_sentence",
      "extra_examples", "synonyms", "antonyms", "difficulty", "status", "category_id"
    ]) {
      assert.ok(vocabCols.includes(col), `vocabulary_words missing column ${col}`);
    }

    const aiConvCols = Object.values(getTableColumns(schema.aiConversations)).map((c) => c.name);
    assert.ok(aiConvCols.includes("learning_level"));

    const aiMsgCols = Object.values(getTableColumns(schema.aiMessages)).map((c) => c.name);
    assert.ok(aiMsgCols.includes("user_id"));

    const reviewHistCols = Object.values(getTableColumns(schema.wordReviewHistory)).map((c) => c.name);
    assert.ok(reviewHistCols.includes("previous_interval"));
    assert.ok(reviewHistCols.includes("new_interval"));

    const quizSeedCols = Object.values(getTableColumns(schema.quizSeedQuestions)).map((c) => c.name);
    assert.ok(quizSeedCols.includes("seed_key"));
    assert.ok(quizSeedCols.includes("options"));
    assert.ok(quizSeedCols.includes("correct_answer"));
  });

  it("fails safely with 503 DATABASE_UNCONFIGURED when DATABASE_URL is absent", () => {
    const prev = process.env.DATABASE_URL;
    try {
      delete process.env.DATABASE_URL;
      assert.equal(isDrizzleConfigured(), false);
      assert.throws(() => getDb(), (err: unknown) => {
        return (
          err instanceof Error &&
          "status" in err &&
          (err as { status: number }).status === 503 &&
          "code" in err &&
          (err as { code: string }).code === "DATABASE_UNCONFIGURED"
        );
      });
    } finally {
      if (prev !== undefined) process.env.DATABASE_URL = prev;
    }
  });

  it("closeDb() completes cleanly when no pool was opened", async () => {
    await closeDb();
  });
});

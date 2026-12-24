import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "./client.js";
import {
  bookmarks,
  quizAttempts,
  quizQuestions,
  userProgress,
  vocabularyCategories,
  vocabularyWords
} from "./schema/index.js";

/**
 * Type-safe Drizzle ORM query helpers for WordWise (`apps/api`).
 *
 * AUTHORIZATION CONTRACT:
 * - Every user-scoped helper REQUIRES an authenticated `userId` verified upstream
 *   by `requireAuth` middleware (never trusted from request body/params).
 * - Public catalog helpers strictly filter to `isVisible = true` / `status = 'published'`.
 * - Quiz question reads NEVER select `correctAnswer` or `explanation` while an attempt
 *   is still `in_progress`.
 */

export async function drizzleListVisibleCategories() {
  const db = getDb();
  return db
    .select({
      id: vocabularyCategories.id,
      name: vocabularyCategories.name,
      slug: vocabularyCategories.slug,
      description: vocabularyCategories.description,
      icon: vocabularyCategories.icon,
      color: vocabularyCategories.color,
      display_order: vocabularyCategories.displayOrder
    })
    .from(vocabularyCategories)
    .where(eq(vocabularyCategories.isVisible, true))
    .orderBy(asc(vocabularyCategories.displayOrder), asc(vocabularyCategories.name));
}

export async function drizzleSearchPublishedVocabulary(params: {
  q?: string;
  categoryId?: string;
  difficulty?: string;
  page: number;
  pageSize: number;
}) {
  const db = getDb();
  const conditions = [eq(vocabularyWords.status, "published")];
  if (params.q && params.q.trim()) {
    const pattern = `%${params.q.trim()}%`;
    const searchCond = or(
      ilike(vocabularyWords.word, pattern),
      ilike(vocabularyWords.definition, pattern),
      ilike(vocabularyWords.explanation, pattern)
    );
    if (searchCond) conditions.push(searchCond);
  }
  if (params.categoryId) conditions.push(eq(vocabularyWords.categoryId, params.categoryId));
  if (params.difficulty && params.difficulty !== "all") {
    conditions.push(eq(vocabularyWords.difficulty, params.difficulty));
  }

  const whereExpr = and(...conditions);
  const offset = (params.page - 1) * params.pageSize;

  const [rows, countRows] = await Promise.all([
    db
      .select({
        id: vocabularyWords.id,
        word: vocabularyWords.word,
        slug: vocabularyWords.slug,
        pronunciation: vocabularyWords.pronunciation,
        part_of_speech: vocabularyWords.partOfSpeech,
        definition: vocabularyWords.definition,
        detailed_definition: vocabularyWords.detailedDefinition,
        explanation: vocabularyWords.explanation,
        example_sentence: vocabularyWords.exampleSentence,
        extra_examples: vocabularyWords.extraExamples,
        synonyms: vocabularyWords.synonyms,
        antonyms: vocabularyWords.antonyms,
        difficulty: vocabularyWords.difficulty,
        status: vocabularyWords.status,
        category_id: vocabularyWords.categoryId,
        category_name: vocabularyCategories.name,
        category_slug: vocabularyCategories.slug,
        category_color: vocabularyCategories.color
      })
      .from(vocabularyWords)
      .innerJoin(vocabularyCategories, eq(vocabularyWords.categoryId, vocabularyCategories.id))
      .where(whereExpr)
      .orderBy(asc(vocabularyWords.word))
      .limit(params.pageSize)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(vocabularyWords)
      .where(whereExpr)
  ]);

  const total = countRows[0]?.count ?? 0;
  return {
    words: rows.map((r) => ({
      id: r.id,
      word: r.word,
      slug: r.slug,
      pronunciation: r.pronunciation,
      part_of_speech: r.part_of_speech,
      definition: r.definition,
      detailed_definition: r.detailed_definition,
      explanation: r.explanation,
      example_sentence: r.example_sentence,
      extra_examples: r.extra_examples,
      synonyms: r.synonyms,
      antonyms: r.antonyms,
      difficulty: r.difficulty,
      status: r.status,
      category_id: r.category_id,
      vocabulary_categories: {
        id: r.category_id,
        name: r.category_name,
        slug: r.category_slug,
        color: r.category_color
      }
    })),
    total
  };
}

export async function drizzleToggleBookmark(userId: string, wordId: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .where(and(eq(bookmarks.userId, userId), eq(bookmarks.wordId, wordId)))
      .limit(1);

    if (existing[0]) {
      await tx
        .delete(bookmarks)
        .where(and(eq(bookmarks.id, existing[0].id), eq(bookmarks.userId, userId)));
      return { wordId, isBookmarked: false };
    }
    await tx.insert(bookmarks).values({ userId, wordId });
    return { wordId, isBookmarked: true };
  });
}

export async function drizzleToggleProgress(userId: string, wordId: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({
        id: userProgress.id,
        isLearned: userProgress.isLearned,
        timesReviewed: userProgress.timesReviewed
      })
      .from(userProgress)
      .where(and(eq(userProgress.userId, userId), eq(userProgress.wordId, wordId)))
      .limit(1);

    const nextLearned = existing[0] ? !existing[0].isLearned : true;
    const nextReviewed = (existing[0]?.timesReviewed ?? 0) + 1;
    const now = new Date();

    await tx
      .insert(userProgress)
      .values({
        userId,
        wordId,
        isLearned: nextLearned,
        timesReviewed: nextReviewed,
        lastReviewedAt: now,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: [userProgress.userId, userProgress.wordId],
        set: {
          isLearned: nextLearned,
          timesReviewed: nextReviewed,
          lastReviewedAt: now,
          updatedAt: now
        }
      });

    return { wordId, isLearned: nextLearned, timesReviewed: nextReviewed };
  });
}

/**
 * Fetches an authenticated user's in-progress quiz attempt and question prompts
 * strictly OMITTING `correctAnswer` and `explanation` to prevent answer leakage.
 */
export async function drizzleGetSafeQuizAttempt(userId: string, attemptId: string) {
  const db = getDb();
  const attemptRows = await db
    .select({
      id: quizAttempts.id,
      user_id: quizAttempts.userId,
      difficulty: quizAttempts.difficulty,
      status: quizAttempts.status,
      total_questions: quizAttempts.totalQuestions,
      correct_answers: quizAttempts.correctAnswers,
      incorrect_answers: quizAttempts.incorrectAnswers,
      score_percentage: quizAttempts.scorePercentage,
      started_at: quizAttempts.startedAt,
      completed_at: quizAttempts.completedAt
    })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.userId, userId)))
    .limit(1);

  const attempt = attemptRows[0];
  if (!attempt) return null;

  const questions = await db
    .select({
      id: quizQuestions.id,
      order_index: quizQuestions.orderIndex,
      question_type: quizQuestions.questionType,
      prompt_text: quizQuestions.promptText,
      options: quizQuestions.options,
      selected_answer: quizQuestions.selectedAnswer,
      answered_at: quizQuestions.answeredAt
    })
    .from(quizQuestions)
    .where(eq(quizQuestions.quizAttemptId, attemptId))
    .orderBy(asc(quizQuestions.orderIndex));

  return { attempt, questions };
}

export async function drizzleListUserBookmarks(userId: string) {
  const db = getDb();
  return db
    .select({
      id: bookmarks.id,
      word_id: bookmarks.wordId,
      created_at: bookmarks.createdAt,
      word: vocabularyWords.word,
      slug: vocabularyWords.slug,
      definition: vocabularyWords.definition,
      pronunciation: vocabularyWords.pronunciation,
      part_of_speech: vocabularyWords.partOfSpeech,
      difficulty: vocabularyWords.difficulty
    })
    .from(bookmarks)
    .innerJoin(vocabularyWords, eq(bookmarks.wordId, vocabularyWords.id))
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt));
}

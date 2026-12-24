import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildServerQuizQuestions, calculateScorePercentage } from "@/lib/utils/learning";
import type {
  PublicQuizQuestion,
  QuestionType,
  QuizAttemptRow,
  QuizDifficulty,
  QuizQuestionRow,
  VocabularyWordRow
} from "@/types/database";

export interface CreateQuizInput {
  userId: string;
  categoryId?: string | null;
  difficulty: QuizDifficulty;
  questionCount: number;
  questionTypes: QuestionType[];
  source: "all" | "bookmarks" | "retry_incorrect";
  sourceAttemptId?: string;
}

/**
 * Generates and persists a quiz attempt strictly on the server.
 * Correct answers are NEVER sent to the browser before submission.
 */
export async function createQuizAttempt(input: CreateQuizInput): Promise<{ attemptId: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: allPublished, error: wordsError } = await supabase
    .from("vocabulary_words")
    .select("*")
    .eq("status", "published");

  if (wordsError) throw new Error(wordsError.message);
  const fullPool = (allPublished ?? []) as VocabularyWordRow[];
  if (fullPool.length < 4) {
    throw new Error("At least 4 published vocabulary words are required to start a quiz.");
  }

  let targetPool = fullPool;

  if (input.source === "bookmarks") {
    const { data: bm } = await supabase
      .from("bookmarks")
      .select("word_id")
      .eq("user_id", input.userId);
    const bmIds = new Set((bm ?? []).map((b) => b.word_id as string));
    targetPool = fullPool.filter((w) => bmIds.has(w.id));
    if (targetPool.length === 0) {
      throw new Error("You have no bookmarked words to quiz yet.");
    }
  } else if (input.source === "retry_incorrect" && input.sourceAttemptId) {
    const { data: wrongRows } = await supabase
      .from("quiz_questions")
      .select("word_id, quiz_attempts!inner(user_id)")
      .eq("quiz_attempt_id", input.sourceAttemptId)
      .eq("is_correct", false)
      .eq("quiz_attempts.user_id", input.userId);
    const wrongIds = new Set(
      (wrongRows ?? []).map((r) => r.word_id as string).filter(Boolean)
    );
    targetPool = fullPool.filter((w) => wrongIds.has(w.id));
    if (targetPool.length === 0) {
      throw new Error("No incorrect questions found to retry from that attempt.");
    }
  } else {
    if (input.categoryId) {
      targetPool = targetPool.filter((w) => w.category_id === input.categoryId);
    }
    if (input.difficulty !== "Mixed") {
      targetPool = targetPool.filter((w) => w.difficulty === input.difficulty);
    }
  }

  if (targetPool.length === 0) {
    throw new Error("No words match this quiz configuration.");
  }

  const generated = buildServerQuizQuestions(
    targetPool,
    fullPool,
    input.questionCount,
    input.questionTypes
  );

  if (generated.length === 0) {
    throw new Error("Unable to generate quiz questions with the selected criteria.");
  }

  const quizType =
    input.source === "bookmarks" || input.categoryId ? "category" : input.difficulty === "Mixed" ? "mixed" : "standard";

  const { data: attempt, error: attemptError } = await supabase
    .from("quiz_attempts")
    .insert({
      user_id: input.userId,
      quiz_type: quizType,
      category_id: input.categoryId ?? null,
      difficulty: input.difficulty,
      question_types: input.questionTypes,
      status: "in_progress",
      total_questions: generated.length,
      correct_answers: 0,
      incorrect_answers: 0,
      score_percentage: 0,
      time_taken: 0
    })
    .select("id")
    .single();

  if (attemptError || !attempt) {
    throw new Error(attemptError?.message ?? "Failed to create quiz attempt.");
  }

  const questionInserts = generated.map((q) => ({
    quiz_attempt_id: attempt.id,
    word_id: q.wordId,
    order_index: q.orderIndex,
    question_type: q.questionType,
    prompt_text: q.promptText,
    options: q.options,
    correct_answer: q.correctAnswer,
    explanation: q.explanation,
    selected_answer: null,
    is_correct: null
  }));

  const { error: qError } = await supabase.from("quiz_questions").insert(questionInserts);
  if (qError) {
    throw new Error(qError.message);
  }

  return { attemptId: attempt.id as string };
}

/**
 * Loads an attempt for the owning user.
 * Strips correctAnswer and explanation for ANY question not yet answered!
 */
export async function getQuizSessionForUser(
  userId: string,
  attemptId: string
): Promise<{ attempt: QuizAttemptRow; questions: PublicQuizQuestion[] } | null> {
  const supabase = await createSupabaseServerClient();

  const { data: attempt } = await supabase
    .from("quiz_attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!attempt) return null;

  const { data: qRows } = await supabase
    .from("quiz_questions")
    .select("*")
    .eq("quiz_attempt_id", attemptId)
    .order("order_index", { ascending: true });

  const questions: PublicQuizQuestion[] = ((qRows ?? []) as QuizQuestionRow[]).map((q) => {
    const answered = q.selected_answer !== null;
    return {
      id: q.id,
      orderIndex: q.order_index,
      questionType: q.question_type,
      promptText: q.prompt_text,
      options: Array.isArray(q.options) ? q.options : [],
      selectedAnswer: q.selected_answer,
      answered,
      ...(answered
        ? {
            isCorrect: Boolean(q.is_correct),
            correctAnswer: q.correct_answer,
            explanation: q.explanation
          }
        : {})
    };
  });

  return { attempt: attempt as QuizAttemptRow, questions };
}

/**
 * Grades a single quiz question strictly on the server and returns immediate feedback.
 */
export async function gradeQuizQuestionServer(
  userId: string,
  attemptId: string,
  questionId: string,
  selectedAnswer: string
): Promise<{
  isCorrect: boolean;
  correctAnswer: string;
  explanation: string;
  attemptCompleted: boolean;
  score: number;
  total: number;
  percentage: number;
}> {
  const supabase = await createSupabaseServerClient();

  const { data: attempt } = await supabase
    .from("quiz_attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!attempt) throw new Error("Quiz attempt not found.");

  const { data: question } = await supabase
    .from("quiz_questions")
    .select("*")
    .eq("id", questionId)
    .eq("quiz_attempt_id", attemptId)
    .maybeSingle();

  if (!question) throw new Error("Quiz question not found.");
  const q = question as QuizQuestionRow;

  // Prevent changing an already graded answer
  if (q.selected_answer === null) {
    const isCorrect = selectedAnswer === q.correct_answer;
    await supabase
      .from("quiz_questions")
      .update({
        selected_answer: selectedAnswer,
        is_correct: isCorrect,
        answered_at: new Date().toISOString()
      })
      .eq("id", questionId);
  }

  // Recompute authoritative totals from persisted questions
  const { data: allQs } = await supabase
    .from("quiz_questions")
    .select("selected_answer, is_correct")
    .eq("quiz_attempt_id", attemptId);

  const list = allQs ?? [];
  const total = list.length;
  const answeredCount = list.filter((r) => r.selected_answer !== null).length;
  const correctCount = list.filter((r) => r.is_correct === true).length;
  const incorrectCount = answeredCount - correctCount;
  const percentage = calculateScorePercentage(correctCount, total);
  const completed = answeredCount >= total;

  const startedMs = new Date((attempt as QuizAttemptRow).started_at).getTime();
  const timeTaken = Math.max(0, Math.round((Date.now() - startedMs) / 1000));

  await supabase
    .from("quiz_attempts")
    .update({
      correct_answers: correctCount,
      incorrect_answers: completed ? total - correctCount : incorrectCount,
      score_percentage: percentage,
      time_taken: timeTaken,
      ...(completed ? { status: "completed", completed_at: new Date().toISOString() } : {})
    })
    .eq("id", attemptId);

  if (completed && (attempt as QuizAttemptRow).status !== "completed") {
    await supabase.from("user_activity").insert({
      user_id: userId,
      activity_type: "quiz_completed",
      metadata: { attempt_id: attemptId, score: correctCount, total, percentage }
    });
  }

  const finalRow = q.selected_answer === null ? selectedAnswer === q.correct_answer : Boolean(q.is_correct);

  return {
    isCorrect: finalRow,
    correctAnswer: q.correct_answer,
    explanation: q.explanation,
    attemptCompleted: completed,
    score: correctCount,
    total,
    percentage
  };
}

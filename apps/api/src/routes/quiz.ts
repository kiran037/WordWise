import { Router } from "express";
import { ApiError, asyncRoute, parseOrThrow, requireUuidParam, sendOk } from "../lib/errors.js";
import { quizAnswerSchema, quizStartSchema } from "../lib/schemas.js";
import { createAdminSupabaseClient, createUserSupabaseClient } from "../lib/supabase.js";
import { requireAuth } from "../middleware/auth.js";

export const quizRouter = Router();
quizRouter.use(requireAuth);

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

quizRouter.get(
  "/attempts",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("quiz_attempts")
      .select("id, quiz_type, difficulty, status, total_questions, correct_answers, incorrect_answers, score_percentage, time_taken, started_at, completed_at")
      .eq("user_id", req.auth!.userId)
      .order("started_at", { ascending: false })
      .limit(30);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch quiz history.");
    return sendOk(res, { attempts: data ?? [] });
  })
);

/**
 * POST /api/v1/quizzes/start
 * Creates an authoritative server-graded quiz attempt using admin client to store
 * `correct_answer` safely out of browser sight while `status = 'in_progress'`.
 */
quizRouter.post(
  "/start",
  asyncRoute(async (req, res) => {
    const cfg = parseOrThrow(quizStartSchema, req.body);
    const userId = req.auth!.userId;
    const admin = createAdminSupabaseClient();

    let wordQuery = admin
      .from("vocabulary_words")
      .select("id, word, definition, example_sentence, difficulty, category_id")
      .eq("status", "published");
    if (cfg.categoryId) wordQuery = wordQuery.eq("category_id", cfg.categoryId);
    if (cfg.difficulty !== "Mixed") wordQuery = wordQuery.eq("difficulty", cfg.difficulty);
    const { data: words, error } = await wordQuery.limit(200);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not load vocabulary pool.");

    const pool = words ?? [];
    if (pool.length < 4) {
      throw new ApiError(400, "INSUFFICIENT_WORDS", "At least 4 matching words are required to start a quiz.");
    }

    const chosen = shuffle(pool).slice(0, Math.min(cfg.questionCount, pool.length));
    const { data: attempt, error: aErr } = await admin
      .from("quiz_attempts")
      .insert({
        user_id: userId,
        quiz_type: cfg.categoryId ? "category" : "standard",
        difficulty: cfg.difficulty,
        category_id: cfg.categoryId ?? null,
        question_types: cfg.questionTypes,
        status: "in_progress",
        total_questions: chosen.length,
        correct_answers: 0,
        incorrect_answers: 0,
        score_percentage: 0,
        time_taken: 0
      })
      .select("id")
      .single();
    if (aErr || !attempt) throw new ApiError(500, "QUIZ_CREATE_ERROR", "Could not create quiz attempt.");

    const qRows = chosen.map((target, idx) => {
      const distractors = shuffle(pool.filter((w) => w.id !== target.id)).slice(0, 3);
      const qType = cfg.questionTypes[idx % cfg.questionTypes.length] ?? "meaning";
      const prompt =
        qType === "word"
          ? `Which word matches this definition? "${target.definition}"`
          : `What is the meaning of "${target.word}"?`;
      const correct = qType === "word" ? target.word : target.definition;
      const options = shuffle([
        correct,
        ...distractors.map((d) => (qType === "word" ? d.word : d.definition))
      ]);
      return {
        quiz_attempt_id: attempt.id,
        word_id: target.id,
        order_index: idx,
        question_type: qType,
        prompt_text: prompt,
        options,
        correct_answer: correct,
        explanation: `${target.word}: ${target.definition} Example: "${target.example_sentence}"`,
        selected_answer: null,
        is_correct: null
      };
    });

    const { error: qErr } = await admin.from("quiz_questions").insert(qRows);
    if (qErr) throw new ApiError(500, "QUIZ_QUESTIONS_ERROR", "Could not create quiz questions.");

    return sendOk(res, { attemptId: attempt.id, totalQuestions: chosen.length }, 201);
  })
);

/**
 * GET /api/v1/quizzes/:attemptId
 * Returns quiz questions WITHOUT leaking `correct_answer` or `explanation` while in progress.
 */
quizRouter.get(
  "/:attemptId",
  asyncRoute(async (req, res) => {
    const attemptId = requireUuidParam(req.params.attemptId);
    const admin = createAdminSupabaseClient();
    const { data: attempt } = await admin
      .from("quiz_attempts")
      .select("id, user_id, difficulty, status, total_questions, correct_answers, incorrect_answers, score_percentage, started_at, completed_at")
      .eq("id", attemptId)
      .maybeSingle();
    if (!attempt || attempt.user_id !== req.auth!.userId) {
      throw new ApiError(404, "NOT_FOUND", "Quiz attempt not found.");
    }

    const { data: questions } = await admin
      .from("quiz_questions")
      .select("id, order_index, question_type, prompt_text, options, selected_answer, answered_at")
      .eq("quiz_attempt_id", attemptId)
      .order("order_index", { ascending: true });

    return sendOk(res, { attempt, questions: questions ?? [] });
  })
);

/**
 * POST /api/v1/quizzes/:attemptId/answer
 * Server-side answer grading. Never reveals correctness until AFTER the answer is locked.
 */
quizRouter.post(
  "/:attemptId/answer",
  asyncRoute(async (req, res) => {
    const { questionId, selectedAnswer } = parseOrThrow(quizAnswerSchema, req.body);
    const attemptId = requireUuidParam(req.params.attemptId);
    const admin = createAdminSupabaseClient();

    const { data: attempt } = await admin
      .from("quiz_attempts")
      .select("id, user_id, status, started_at, total_questions")
      .eq("id", attemptId)
      .maybeSingle();
    if (!attempt || attempt.user_id !== req.auth!.userId) {
      throw new ApiError(404, "NOT_FOUND", "Quiz attempt not found.");
    }
    if (attempt.status === "completed") {
      throw new ApiError(409, "ATTEMPT_LOCKED", "This quiz attempt is already completed.");
    }

    const { data: question } = await admin
      .from("quiz_questions")
      .select("id, correct_answer, explanation, answered_at")
      .eq("id", questionId)
      .eq("quiz_attempt_id", attemptId)
      .maybeSingle();
    if (!question) throw new ApiError(404, "NOT_FOUND", "Quiz question not found.");
    if (question.answered_at) {
      throw new ApiError(409, "ALREADY_ANSWERED", "This question has already been answered.");
    }

    const isCorrect =
      selectedAnswer.trim().toLowerCase() === String(question.correct_answer).trim().toLowerCase();

    await admin
      .from("quiz_questions")
      .update({
        selected_answer: selectedAnswer,
        is_correct: isCorrect,
        answered_at: new Date().toISOString()
      })
      .eq("id", questionId);

    const { data: allQs } = await admin
      .from("quiz_questions")
      .select("is_correct, answered_at")
      .eq("quiz_attempt_id", attemptId);
    const answered = (allQs ?? []).filter((q) => Boolean(q.answered_at));
    const completed = answered.length === Number(attempt.total_questions);

    if (completed) {
      const correctCount = answered.filter((q) => Boolean(q.is_correct)).length;
      const incorrectCount = answered.length - correctCount;
      const scorePct =
        answered.length > 0 ? Math.round((correctCount / answered.length) * 10000) / 100 : 0;
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - new Date(String(attempt.started_at)).getTime()) / 1000)
      );
      await admin
        .from("quiz_attempts")
        .update({
          status: "completed",
          correct_answers: correctCount,
          incorrect_answers: incorrectCount,
          score_percentage: scorePct,
          time_taken: elapsedSec,
          completed_at: new Date().toISOString()
        })
        .eq("id", attemptId);
    }

    return sendOk(res, {
      questionId,
      isCorrect,
      correctAnswer: question.correct_answer,
      explanation: question.explanation,
      quizCompleted: completed
    });
  })
);

quizRouter.get(
  "/:attemptId/results",
  asyncRoute(async (req, res) => {
    const attemptId = requireUuidParam(req.params.attemptId);
    const admin = createAdminSupabaseClient();
    const { data: attempt } = await admin
      .from("quiz_attempts")
      .select("*")
      .eq("id", attemptId)
      .maybeSingle();
    if (!attempt || attempt.user_id !== req.auth!.userId) {
      throw new ApiError(404, "NOT_FOUND", "Quiz attempt not found.");
    }
    if (attempt.status !== "completed") {
      throw new ApiError(409, "ATTEMPT_IN_PROGRESS", "Finish all questions before viewing results.");
    }
    const { data: questions } = await admin
      .from("quiz_questions")
      .select("id, order_index, question_type, prompt_text, options, selected_answer, correct_answer, is_correct, explanation")
      .eq("quiz_attempt_id", attemptId)
      .order("order_index", { ascending: true });
    return sendOk(res, { attempt, questions: questions ?? [] });
  })
);

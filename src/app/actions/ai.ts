"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AiServiceError, generateAiJson, generateAiText } from "@/lib/ai/gemini";
import {
  buildComparisonPrompt,
  buildDailyPlanPrompt,
  buildDiscoveryPrompt,
  buildInsightsPrompt,
  buildSentenceBuilderPrompt,
  buildSentenceCheckPrompt,
  buildSmartQuizPrompt,
  buildTutorSystemPrompt,
  buildWordExplainerPrompt,
  buildWritingPrompt
} from "@/lib/ai/prompts";
import {
  aiConversationSummarySchema,
  aiDailyPlanOutputSchema,
  aiInsightsOutputSchema,
  aiPreferencesSchema,
  aiSentenceBuilderOutputSchema,
  aiSentenceCheckSchema,
  aiSmartQuizOutputSchema,
  aiWordComparisonOutputSchema,
  aiWordDiscoveryOutputSchema,
  aiWordExplanationSchema,
  aiWritingFeedbackSchema,
  checkSentenceRequestSchema,
  dailyPlanRequestSchema,
  explainWordRequestSchema,
  sentenceBuilderRequestSchema,
  smartQuizRequestSchema,
  tutorChatRequestSchema,
  wordComparisonRequestSchema,
  wordDiscoveryRequestSchema,
  writingAssistantRequestSchema
} from "@/lib/ai/schemas";
import {
  buildConversationTitle,
  isValidUuid,
  type ChatMessageItem,
  type ConversationHistoryItem
} from "@/lib/ai/history";
import { loadConversationMessages, loadUserConversations } from "@/lib/ai/history.server";
import { calculateNextReviewSchedule, type ReviewRating } from "@/lib/ai/spaced-repetition";
import { getStudentDashboardData } from "@/services/student.service";
import type { ActionResult } from "@/app/actions/student";

function formatAiError(err: unknown): { error: string; errorCode: string } {
  if (err instanceof AiServiceError) {
    return { error: err.message, errorCode: err.code };
  }
  return {
    error: err instanceof Error ? err.message : "AI request failed.",
    errorCode: "UNKNOWN_ERROR"
  };
}

async function getUserCorrectionStyle(userId: string): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("ai_user_preferences")
    .select("correction_style")
    .eq("user_id", userId)
    .maybeSingle();
  return (data?.correction_style as string) || "gentle";
}

export async function sendTutorMessageAction(rawInput: unknown): Promise<
  ActionResult<{ conversationId: string; reply: string; model: string }>
> {
  const requestId = crypto.randomUUID();
  const actionStart = Date.now();
  try {
    const auth = await requireAuth();
    const parsed = tutorChatRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid message.",
        errorCode: "INVALID_INPUT"
      };
    }
    const { message, learningLevel, mode, scenario } = parsed.data;
    console.info(
      `[WordWise Tutor Action] start requestId=${requestId} mode=${mode} level=${learningLevel}`
    );
    const supabase = await createSupabaseServerClient();
    let conversationId = parsed.data.conversationId;

    // Verify ownership of existing conversation + load history & prefs in parallel.
    // New conversations are created ONLY after Gemini succeeds (no empty orphaned rows!).
    const ownershipPromise = conversationId
      ? supabase
          .from("ai_conversations")
          .select("id")
          .eq("id", conversationId)
          .eq("user_id", auth.userId)
          .eq("mode", mode)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null });

    const historyPromise = conversationId
      ? supabase
          .from("ai_messages")
          .select("role, content")
          .eq("conversation_id", conversationId)
          .eq("user_id", auth.userId)
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: [] as Array<{ role: string; content: string }>, error: null });

    const [ownershipRes, prevRes, correctionStyle] = await Promise.all([
      ownershipPromise,
      historyPromise,
      getUserCorrectionStyle(auth.userId)
    ]);

    if (conversationId && (ownershipRes.error || !ownershipRes.data)) {
      return {
        ok: false,
        error: "Conversation not found.",
        errorCode: "NOT_FOUND"
      };
    }

    const historyContents = (prevRes.data ?? [])
      .slice()
      .reverse()
      .map((m) => ({
        role: (m.role === "assistant" ? "model" : "user") as "user" | "model",
        parts: [{ text: String(m.content) }]
      }));

    historyContents.push({ role: "user", parts: [{ text: message }] });

    const { text: reply, model } = await generateAiText({
      userId: auth.userId,
      feature: mode === "conversation" ? "conversation" : "tutor",
      systemInstruction: buildTutorSystemPrompt({
        learningLevel,
        correctionStyle,
        mode,
        scenario
      }),
      contents: historyContents,
      inputLength: message.length,
      requestId
    });

    const nowMs = Date.now();
    const isNewConv = !conversationId;
    if (!conversationId) {
      const { data: conv, error: convErr } = await supabase
        .from("ai_conversations")
        .insert({
          user_id: auth.userId,
          title: buildConversationTitle(message, mode, scenario),
          mode,
          scenario: scenario ?? null,
          learning_level: learningLevel,
          updated_at: new Date(nowMs + 2).toISOString()
        })
        .select("id")
        .single();
      if (convErr || !conv) {
        return {
          ok: false,
          error: convErr?.message ?? "Failed to save chat.",
          errorCode: "UNKNOWN_ERROR"
        };
      }
      conversationId = conv.id as string;
    }

    // Uniform object keys on BOTH rows prevent PostgREST PGRST102 ("All object keys must match")!
    const [msgRes] = await Promise.all([
      supabase.from("ai_messages").insert([
        {
          conversation_id: conversationId,
          user_id: auth.userId,
          role: "user",
          content: message,
          metadata: {},
          created_at: new Date(nowMs).toISOString()
        },
        {
          conversation_id: conversationId,
          user_id: auth.userId,
          role: "assistant",
          content: reply,
          metadata: { model },
          created_at: new Date(nowMs + 1).toISOString()
        }
      ]),
      isNewConv
        ? Promise.resolve({ error: null })
        : supabase
            .from("ai_conversations")
            .update({ updated_at: new Date(nowMs + 2).toISOString(), learning_level: learningLevel })
            .eq("id", conversationId)
            .eq("user_id", auth.userId)
    ]);

    if (msgRes.error) {
      console.error(
        `[WordWise Tutor Action] message_save_failed requestId=${requestId} code=${msgRes.error.code ?? "UNKNOWN"}`
      );
      return {
        ok: false,
        error: "Reply generated, but saving to history failed.",
        errorCode: "PERSISTENCE_ERROR"
      };
    }

    revalidatePath("/ai/tutor");
    revalidatePath("/ai/conversation");
    console.info(
      `[WordWise Tutor Action] done requestId=${requestId} durationMs=${Date.now() - actionStart} ok=true`
    );
    return { ok: true, data: { conversationId, reply, model } };
  } catch (err) {
    const formatted = formatAiError(err);
    console.warn(
      `[WordWise Tutor Action] fail requestId=${requestId} durationMs=${Date.now() - actionStart} code=${formatted.errorCode}`
    );
    return { ok: false, ...formatted };
  }
}

export async function getConversationsAction(
  mode: "tutor" | "conversation"
): Promise<ActionResult<ConversationHistoryItem[]>> {
  try {
    const auth = await requireAuth();
    const { items, error } = await loadUserConversations(auth.userId, mode, 30);
    if (error) return { ok: false, error, errorCode: "DB_ERROR" };
    return { ok: true, data: items };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function getConversationMessagesAction(
  conversationId: string,
  mode: "tutor" | "conversation"
): Promise<
  ActionResult<{
    conversation: { id: string; title: string; scenario: string | null; learning_level: string };
    messages: ChatMessageItem[];
  }>
> {
  try {
    const auth = await requireAuth();
    const res = await loadConversationMessages(auth.userId, conversationId, mode);
    if (res.error) return { ok: false, error: res.error, errorCode: "DB_ERROR" };
    if (res.notFound || !res.conversation) {
      return { ok: false, error: "This conversation could not be found.", errorCode: "NOT_FOUND" };
    }
    return { ok: true, data: { conversation: res.conversation, messages: res.messages } };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function deleteConversationAction(conversationId: string): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    if (!isValidUuid(conversationId)) {
      return { ok: false, error: "Invalid conversation ID.", errorCode: "INVALID_INPUT" };
    }
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("ai_conversations")
      .delete()
      .eq("id", conversationId)
      .eq("user_id", auth.userId)
      .select("id");
    if (error) return { ok: false, error: error.message, errorCode: "DELETE_ERROR" };
    if (!data || data.length === 0) {
      return { ok: false, error: "Conversation not found.", errorCode: "NOT_FOUND" };
    }
    revalidatePath("/ai/tutor");
    revalidatePath("/ai/conversation");
    return { ok: true, message: "Conversation deleted." };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function summarizeConversationAction(
  conversationId: string
): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();
    const { data: msgs } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .eq("user_id", auth.userId)
      .order("created_at", { ascending: true })
      .limit(30);
    if (!msgs || msgs.length < 2) {
      return { ok: false, error: "Have at least one exchange before generating a summary." };
    }
    const transcript = msgs.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
    const prompt = `Review this English practice conversation and return strict JSON feedback:\n${transcript}\nJSON keys: overallSummary (string), grammarFeedback (string[]), vocabularyFeedback (string[]), sentenceImprovements ([{original, better}]), naturalExpressions (string[]), commonMistakes (string[]).`;
    const res = await generateAiJson({
      userId: auth.userId,
      feature: "conversation",
      prompt,
      schema: aiConversationSummarySchema,
      inputLength: transcript.length
    });
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function explainWordWithAiAction(
  rawInput: unknown
): Promise<ActionResult<{ explanation: unknown; cached: boolean }>> {
  try {
    const auth = await requireAuth();
    const parsed = explainWordRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." };
    }
    const { word, level, wordId } = parsed.data;
    const cacheKey = `explainer:${word.toLowerCase()}:${level}`;
    const supabase = await createSupabaseServerClient();

    const { data: cached } = await supabase
      .from("ai_generated_content")
      .select("content")
      .eq("cache_key", cacheKey)
      .maybeSingle();
    if (cached?.content) {
      return { ok: true, data: { explanation: cached.content, cached: true } };
    }

    const res = await generateAiJson({
      userId: auth.userId,
      feature: "explainer",
      prompt: buildWordExplainerPrompt(word, level),
      schema: aiWordExplanationSchema,
      inputLength: word.length,
      cacheKey
    });

    await supabase.from("ai_generated_content").upsert(
      {
        cache_key: cacheKey,
        feature: "explainer",
        word_id: wordId ?? null,
        user_id: auth.userId,
        content: res.data,
        model: res.model,
        review_status: "private"
      },
      { onConflict: "cache_key" }
    );

    return { ok: true, data: { explanation: res.data, cached: false } };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function checkWordSentenceAction(rawInput: unknown): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = checkSentenceRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid sentence." };
    }
    const res = await generateAiJson({
      userId: auth.userId,
      feature: "explainer",
      prompt: buildSentenceCheckPrompt(parsed.data.word, parsed.data.sentence),
      schema: aiSentenceCheckSchema,
      inputLength: parsed.data.sentence.length
    });
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function analyzeWritingAction(rawInput: unknown): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = writingAssistantRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid writing input." };
    }
    const res = await generateAiJson({
      userId: auth.userId,
      feature: "writing",
      prompt: buildWritingPrompt(parsed.data.text, parsed.data.mode, parsed.data.level),
      schema: aiWritingFeedbackSchema,
      inputLength: parsed.data.text.length
    });
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function generateSmartQuizAction(
  rawInput: unknown
): Promise<ActionResult<{ attemptId: string }>> {
  try {
    const auth = await requireAuth();
    const parsed = smartQuizRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid quiz request." };
    }
    const d = parsed.data;
    const supabase = await createSupabaseServerClient();

    // Gather real words based on selected focus
    let targetWords: string[] = [];
    if (d.focus === "learned") {
      const { data } = await supabase
        .from("user_progress")
        .select("vocabulary_words(word)")
        .eq("user_id", auth.userId)
        .eq("is_learned", true)
        .limit(15);
      targetWords = (data ?? []).map((r) => extractWord(r.vocabulary_words)).filter(Boolean);
    } else if (d.focus === "bookmarked") {
      const { data } = await supabase
        .from("bookmarks")
        .select("vocabulary_words(word)")
        .eq("user_id", auth.userId)
        .limit(15);
      targetWords = (data ?? []).map((r) => extractWord(r.vocabulary_words)).filter(Boolean);
    } else if (d.focus === "incorrect") {
      const { data } = await supabase
        .from("quiz_questions")
        .select("vocabulary_words(word), quiz_attempts!inner(user_id)")
        .eq("is_correct", false)
        .eq("quiz_attempts.user_id", auth.userId)
        .limit(15);
      targetWords = Array.from(
        new Set((data ?? []).map((r) => extractWord(r.vocabulary_words)).filter(Boolean))
      );
    } else if (d.categoryId) {
      const { data } = await supabase
        .from("vocabulary_words")
        .select("word")
        .eq("category_id", d.categoryId)
        .eq("status", "published")
        .limit(15);
      targetWords = (data ?? []).map((r) => String(r.word));
    }

    const res = await generateAiJson({
      userId: auth.userId,
      feature: "smart_quiz",
      prompt: buildSmartQuizPrompt({
        questionCount: d.questionCount,
        difficulty: d.difficulty,
        questionType: d.questionType,
        topic: d.topic,
        targetWords
      }),
      schema: aiSmartQuizOutputSchema,
      inputLength: (d.topic ?? "").length + targetWords.join(",").length
    });

    const normalizeQType = (
      raw: string
    ): "meaning" | "word" | "sentence" | "synonym" | "antonym" | "identification" => {
      const s = raw.toLowerCase();
      if (s.includes("synonym")) return "synonym";
      if (s.includes("antonym")) return "antonym";
      if (s.includes("blank") || s.includes("sentence")) return "sentence";
      if (s.includes("ident") || s.includes("error")) return "identification";
      if (s.includes("word") && !s.includes("meaning")) return "word";
      return "meaning";
    };

    const qTypes = Array.from(new Set(res.data.questions.map((q) => normalizeQType(q.questionType))));

    // Save into existing server-graded quiz_attempts & quiz_questions tables!
    const { data: attempt, error: aErr } = await supabase
      .from("quiz_attempts")
      .insert({
        user_id: auth.userId,
        quiz_type: "ai_generated",
        difficulty: d.difficulty,
        category_id: d.categoryId ?? null,
        question_types: qTypes,
        status: "in_progress",
        total_questions: res.data.questions.length,
        correct_answers: 0,
        incorrect_answers: 0,
        score_percentage: 0,
        time_taken: 0
      })
      .select("id")
      .single();
    if (aErr || !attempt) return { ok: false, error: aErr?.message ?? "Could not save AI quiz." };

    const qRows = res.data.questions.map((q, idx) => ({
      quiz_attempt_id: attempt.id,
      word_id: null,
      order_index: idx,
      question_type: normalizeQType(q.questionType),
      prompt_text: q.prompt,
      options: q.options,
      correct_answer: q.correctAnswer,
      explanation: `${q.explanation}${q.memoryTip ? ` Memory tip: ${q.memoryTip}` : ""}`,
      selected_answer: null,
      is_correct: null
    }));

    const { error: qErr } = await supabase.from("quiz_questions").insert(qRows);
    if (qErr) return { ok: false, error: qErr.message };

    return { ok: true, data: { attemptId: attempt.id as string } };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

function extractWord(rel: unknown): string {
  if (!rel) return "";
  if (Array.isArray(rel)) return String((rel[0] as { word?: string } | undefined)?.word ?? "");
  return String((rel as { word?: string }).word ?? "");
}

export async function generateLearningInsightsAction(): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const stats = await getStudentDashboardData(auth.userId);
    const summaryPayload = {
      totalPublishedWords: stats.totalWords,
      wordsLearned: stats.learnedCount,
      bookmarkedWords: stats.bookmarkedCount,
      quizzesCompleted: stats.quizzesCompleted,
      averageAccuracy: stats.averageAccuracy,
      currentStreakDays: stats.currentStreak,
      dailyGoal: stats.dailyGoal,
      learnedToday: stats.learnedToday,
      categoryProgress: stats.categories.map((c) => ({
        name: c.name,
        learned: c.learnedCount,
        total: c.wordCount
      })),
      recommendedUnlearnedWords: stats.recommendedWords.map((w) => w.word)
    };

    const res = await generateAiJson({
      userId: auth.userId,
      feature: "insights",
      prompt: buildInsightsPrompt(JSON.stringify(summaryPayload)),
      schema: aiInsightsOutputSchema,
      inputLength: 200
    });

    const supabase = await createSupabaseServerClient();
    await supabase.from("ai_learning_recommendations").insert({
      user_id: auth.userId,
      insights: res.data,
      model: res.model
    });
    revalidatePath("/dashboard");
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function generateSentenceBuilderAction(
  rawInput: unknown
): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = sentenceBuilderRequestSchema.safeParse(rawInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    const res = await generateAiJson({
      userId: auth.userId,
      feature: "sentence_builder",
      prompt: buildSentenceBuilderPrompt(
        parsed.data.word,
        parsed.data.difficulty,
        parsed.data.context
      ),
      schema: aiSentenceBuilderOutputSchema,
      inputLength: parsed.data.word.length,
      cacheKey: `${parsed.data.word}:${parsed.data.difficulty}:${parsed.data.context}`
    });
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function compareWordsAction(rawInput: unknown): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = wordComparisonRequestSchema.safeParse(rawInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter 2–4 words." };
    const normalized = parsed.data.words.map((w) => w.toLowerCase()).sort().join("|");
    const cacheKey = `comparison:${normalized}`;
    const supabase = await createSupabaseServerClient();

    const { data: cached } = await supabase
      .from("ai_generated_content")
      .select("content")
      .eq("cache_key", cacheKey)
      .maybeSingle();
    if (cached?.content) return { ok: true, data: cached.content };

    const res = await generateAiJson({
      userId: auth.userId,
      feature: "comparison",
      prompt: buildComparisonPrompt(parsed.data.words),
      schema: aiWordComparisonOutputSchema,
      inputLength: normalized.length,
      cacheKey
    });

    await supabase.from("ai_generated_content").upsert(
      {
        cache_key: cacheKey,
        feature: "comparison",
        user_id: auth.userId,
        content: res.data,
        model: res.model,
        review_status: "private"
      },
      { onConflict: "cache_key" }
    );
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function discoverWordsAction(rawInput: unknown): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = wordDiscoveryRequestSchema.safeParse(rawInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid query." };
    const res = await generateAiJson({
      userId: auth.userId,
      feature: "discovery",
      prompt: buildDiscoveryPrompt(parsed.data.query, parsed.data.level, parsed.data.count),
      schema: aiWordDiscoveryOutputSchema,
      inputLength: parsed.data.query.length,
      cacheKey: `${parsed.data.query}:${parsed.data.level}:${parsed.data.count}`
    });
    return { ok: true, data: res.data };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function saveDiscoveredWordDraftAction(wordObj: {
  word: string;
  meaning: string;
  pronunciation: string;
  partOfSpeech: string;
  exampleSentence: string;
  difficulty: "Easy" | "Medium" | "Hard";
  synonyms: string[];
  antonyms: string[];
}): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("ai_generated_content").insert({
      feature: "discovery",
      user_id: auth.userId,
      content: wordObj,
      review_status: "pending_review"
    });
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      message: `Saved "${wordObj.word}" to your personal list & submitted for admin review.`
    };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function generateDailyPlanAction(rawInput: unknown): Promise<ActionResult<unknown>> {
  try {
    const auth = await requireAuth();
    const parsed = dailyPlanRequestSchema.safeParse(rawInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid plan input." };
    const supabase = await createSupabaseServerClient();
    const today = new Date().toISOString().slice(0, 10);

    const { count: dueCount } = await supabase
      .from("word_review_schedules")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.userId)
      .lte("next_review_at", new Date().toISOString());

    const res = await generateAiJson({
      userId: auth.userId,
      feature: "daily_plan",
      prompt: buildDailyPlanPrompt({
        durationMinutes: parsed.data.durationMinutes,
        difficulty: parsed.data.difficulty,
        categories: parsed.data.categories,
        wordGoal: parsed.data.wordGoal,
        dueReviewCount: dueCount ?? 0
      }),
      schema: aiDailyPlanOutputSchema,
      inputLength: 100
    });

    const { data: plan, error: pErr } = await supabase
      .from("daily_learning_plans")
      .upsert(
        {
          user_id: auth.userId,
          plan_date: today,
          duration_minutes: parsed.data.durationMinutes,
          difficulty: parsed.data.difficulty,
          categories: parsed.data.categories,
          word_goal: parsed.data.wordGoal,
          summary: res.data.summary
        },
        { onConflict: "user_id,plan_date" }
      )
      .select("id")
      .single();
    if (pErr || !plan) return { ok: false, error: pErr?.message ?? "Failed to save plan." };

    await supabase.from("daily_learning_tasks").delete().eq("plan_id", plan.id);
    await supabase.from("daily_learning_tasks").insert(
      res.data.tasks.map((t, idx) => ({
        plan_id: plan.id,
        user_id: auth.userId,
        task_type: t.taskType,
        title: t.title,
        description: t.description,
        duration_minutes: t.durationMinutes,
        target_href: t.targetHref,
        is_completed: false,
        order_index: idx
      }))
    );

    revalidatePath("/ai/daily-plan");
    return { ok: true, data: res.data, message: "Daily learning plan generated!" };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function toggleDailyTaskAction(
  taskId: string,
  completed: boolean
): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("daily_learning_tasks")
      .update({
        is_completed: completed,
        completed_at: completed ? new Date().toISOString() : null
      })
      .eq("id", taskId)
      .eq("user_id", auth.userId);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/ai/daily-plan");
    return { ok: true };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function submitWordReviewAction(
  wordId: string,
  rating: ReviewRating
): Promise<ActionResult<{ intervalDays: number; nextReviewAt: string }>> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("word_review_schedules")
      .select("*")
      .eq("user_id", auth.userId)
      .eq("word_id", wordId)
      .maybeSingle();

    const prevInterval = Number(existing?.interval_days ?? 0);
    const next = calculateNextReviewSchedule(
      {
        easeFactor: Number(existing?.ease_factor ?? 2.5),
        intervalDays: prevInterval,
        repetitions: Number(existing?.repetitions ?? 0),
        lapses: Number(existing?.lapses ?? 0)
      },
      rating
    );

    await supabase.from("word_review_schedules").upsert(
      {
        user_id: auth.userId,
        word_id: wordId,
        ease_factor: next.easeFactor,
        interval_days: next.intervalDays,
        repetitions: next.repetitions,
        lapses: next.lapses,
        last_rating: rating,
        last_reviewed_at: new Date().toISOString(),
        next_review_at: next.nextReviewAt
      },
      { onConflict: "user_id,word_id" }
    );
    await supabase.from("word_review_history").insert({
      user_id: auth.userId,
      word_id: wordId,
      rating,
      previous_interval: prevInterval,
      new_interval: next.intervalDays
    });
    revalidatePath("/revision");
    return {
      ok: true,
      data: { intervalDays: next.intervalDays, nextReviewAt: next.nextReviewAt },
      message: `Scheduled next review in ${next.intervalDays} day(s).`
    };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

export async function saveAiPreferencesAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const parsed = aiPreferencesSchema.safeParse(rawInput);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid preferences." };
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("ai_user_preferences").upsert(
      {
        user_id: auth.userId,
        proficiency_level: parsed.data.proficiencyLevel,
        explanation_complexity: parsed.data.explanationComplexity,
        learning_goals: parsed.data.learningGoals,
        preferred_categories: parsed.data.preferredCategories,
        daily_study_minutes: parsed.data.dailyStudyMinutes,
        correction_style: parsed.data.correctionStyle
      },
      { onConflict: "user_id" }
    );
    if (error) return { ok: false, error: error.message };
    revalidatePath("/ai");
    return { ok: true, message: "AI learning preferences saved." };
  } catch (err) {
    return { ok: false, ...formatAiError(err) };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  feedbackSchema,
  legacyMigrationSchema,
  profileUpdateSchema,
  quizAnswerSchema,
  quizConfigSchema,
  userSettingsSchema
} from "@/lib/validation/schemas";
import { createQuizAttempt, gradeQuizQuestionServer } from "@/services/quiz.service";
import { calculateScorePercentage } from "@/lib/utils/learning";
import { ROUTES } from "@/config/site";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  data?: T;
  error?: string;
  errorCode?: string;
}

export async function toggleLearnedAction(wordId: string): Promise<ActionResult<{ isLearned: boolean }>> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();

    const { data: existing } = await supabase
      .from("user_progress")
      .select("id, is_learned, times_reviewed")
      .eq("user_id", auth.userId)
      .eq("word_id", wordId)
      .maybeSingle();

    const nextLearned = !existing?.is_learned;
    const now = new Date().toISOString();

    if (existing) {
      const { error } = await supabase
        .from("user_progress")
        .update({
          is_learned: nextLearned,
          times_reviewed: Number(existing.times_reviewed ?? 0) + 1,
          last_reviewed_at: now
        })
        .eq("id", existing.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.from("user_progress").insert({
        user_id: auth.userId,
        word_id: wordId,
        is_learned: true,
        times_reviewed: 1,
        last_reviewed_at: now
      });
      if (error) return { ok: false, error: error.message };
    }

    await supabase.from("user_activity").insert({
      user_id: auth.userId,
      activity_type: nextLearned ? "word_learned" : "word_unlearned",
      metadata: { word_id: wordId }
    });

    revalidatePath(ROUTES.dashboard);
    revalidatePath(ROUTES.vocabulary);
    revalidatePath(ROUTES.progress);
    revalidatePath(ROUTES.bookmarks);
    return {
      ok: true,
      data: { isLearned: nextLearned },
      message: nextLearned ? "Word marked as learned." : "Word removed from learned list."
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update progress." };
  }
}

export async function toggleBookmarkAction(
  wordId: string
): Promise<ActionResult<{ isBookmarked: boolean }>> {
  try {
    const auth = await requireAuth();
    const supabase = await createSupabaseServerClient();

    const { data: existing } = await supabase
      .from("bookmarks")
      .select("id")
      .eq("user_id", auth.userId)
      .eq("word_id", wordId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase.from("bookmarks").delete().eq("id", existing.id);
      if (error) return { ok: false, error: error.message };
      revalidatePath(ROUTES.dashboard);
      revalidatePath(ROUTES.vocabulary);
      revalidatePath(ROUTES.bookmarks);
      return { ok: true, data: { isBookmarked: false }, message: "Bookmark removed." };
    }

    const { error } = await supabase.from("bookmarks").insert({
      user_id: auth.userId,
      word_id: wordId
    });
    if (error) return { ok: false, error: error.message };

    await supabase.from("user_activity").insert({
      user_id: auth.userId,
      activity_type: "word_bookmarked",
      metadata: { word_id: wordId }
    });

    revalidatePath(ROUTES.dashboard);
    revalidatePath(ROUTES.vocabulary);
    revalidatePath(ROUTES.bookmarks);
    return { ok: true, data: { isBookmarked: true }, message: "Word saved to bookmarks." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update bookmark." };
  }
}

export async function createQuizAction(rawInput: unknown): Promise<ActionResult<{ attemptId: string }>> {
  try {
    const auth = await requireAuth();
    const parsed = quizConfigSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid quiz configuration." };
    }
    const { attemptId } = await createQuizAttempt({
      userId: auth.userId,
      categoryId: parsed.data.categoryId ?? null,
      difficulty: parsed.data.difficulty,
      questionCount: parsed.data.questionCount,
      questionTypes: parsed.data.questionTypes,
      source: parsed.data.source,
      sourceAttemptId: parsed.data.sourceAttemptId
    });
    return { ok: true, data: { attemptId } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not start quiz." };
  }
}

export async function submitQuizAnswerAction(rawInput: unknown): Promise<
  ActionResult<{
    isCorrect: boolean;
    correctAnswer: string;
    explanation: string;
    attemptCompleted: boolean;
    score: number;
    total: number;
    percentage: number;
  }>
> {
  try {
    const auth = await requireAuth();
    const parsed = quizAnswerSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid answer submission." };
    }
    const graded = await gradeQuizQuestionServer(
      auth.userId,
      parsed.data.attemptId,
      parsed.data.questionId,
      parsed.data.selectedAnswer
    );
    if (graded.attemptCompleted) {
      revalidatePath(ROUTES.dashboard);
      revalidatePath(ROUTES.progress);
    }
    return { ok: true, data: graded };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to grade answer." };
  }
}

export async function updateProfileAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const parsed = profileUpdateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile data." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName })
      .eq("id", auth.userId);
    if (error) return { ok: false, error: error.message };
    revalidatePath(ROUTES.profile);
    revalidatePath(ROUTES.dashboard);
    return { ok: true, message: "Profile updated successfully." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not update profile." };
  }
}

export async function updateSettingsAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const parsed = userSettingsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("user_settings").upsert(
      {
        user_id: auth.userId,
        theme: parsed.data.theme,
        daily_goal: parsed.data.dailyGoal,
        preferred_difficulty: parsed.data.preferredDifficulty,
        pronunciation_rate: parsed.data.pronunciationRate,
        pronunciation_accent: parsed.data.pronunciationAccent,
        auto_play_audio: parsed.data.autoPlayAudio,
        notification_preferences: parsed.data.notificationPreferences
      },
      { onConflict: "user_id" }
    );
    if (error) return { ok: false, error: error.message };
    revalidatePath(ROUTES.settings);
    revalidatePath(ROUTES.dashboard);
    return { ok: true, message: "Preferences saved." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not save settings." };
  }
}

export async function submitFeedbackAction(rawInput: unknown): Promise<ActionResult> {
  try {
    const auth = await requireAuth();
    const parsed = feedbackSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid feedback submission." };
    }
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("feedback").insert({
      user_id: auth.userId,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "open"
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, message: "Thank you! Your feedback has been submitted." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not submit feedback." };
  }
}

/**
 * Safe, idempotent migration of legacy v1 Local Storage data into the authenticated user's account.
 * Never deletes local data and prevents duplicate imports.
 */
export async function importLegacyDataAction(rawInput: unknown): Promise<
  ActionResult<{ learnedImported: number; bookmarksImported: number; quizzesImported: number; skippedDuplicates: number }>
> {
  try {
    const auth = await requireAuth();
    const parsed = legacyMigrationSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, error: "Legacy Local Storage payload failed validation." };
    }

    const supabase = await createSupabaseServerClient();
    const { data: wordRows } = await supabase
      .from("vocabulary_words")
      .select("id, legacy_id")
      .not("legacy_id", "is", null);

    const legacyToUuid = new Map<number, string>();
    for (const row of wordRows ?? []) {
      legacyToUuid.set(Number(row.legacy_id), row.id as string);
    }

    let learnedImported = 0;
    let bookmarksImported = 0;
    let quizzesImported = 0;
    let skippedDuplicates = 0;

    // Learned words (upsert, never downgrades already-learned records)
    for (const legacyId of new Set(parsed.data.learnedLegacyIds)) {
      const uuid = legacyToUuid.get(legacyId);
      if (!uuid) continue;
      const { data: existing } = await supabase
        .from("user_progress")
        .select("id, is_learned")
        .eq("user_id", auth.userId)
        .eq("word_id", uuid)
        .maybeSingle();
      if (existing?.is_learned) {
        skippedDuplicates++;
        continue;
      }
      await supabase.from("user_progress").upsert(
        {
          user_id: auth.userId,
          word_id: uuid,
          is_learned: true,
          times_reviewed: 1,
          last_reviewed_at: new Date().toISOString()
        },
        { onConflict: "user_id,word_id" }
      );
      learnedImported++;
    }

    // Bookmarks (deduplicated)
    for (const legacyId of new Set(parsed.data.bookmarkedLegacyIds)) {
      const uuid = legacyToUuid.get(legacyId);
      if (!uuid) continue;
      const { data: existing } = await supabase
        .from("bookmarks")
        .select("id")
        .eq("user_id", auth.userId)
        .eq("word_id", uuid)
        .maybeSingle();
      if (existing) {
        skippedDuplicates++;
        continue;
      }
      await supabase.from("bookmarks").insert({ user_id: auth.userId, word_id: uuid });
      bookmarksImported++;
    }

    // Quiz history (deduplicated by completed_at + total + correct)
    const { data: existingQuizzes } = await supabase
      .from("quiz_attempts")
      .select("completed_at, total_questions, correct_answers")
      .eq("user_id", auth.userId);
    const quizKeys = new Set(
      (existingQuizzes ?? []).map(
        (q) => `${new Date(q.completed_at as string).toISOString()}|${q.total_questions}|${q.correct_answers}`
      )
    );

    for (const q of parsed.data.quizHistory) {
      const dt = new Date(q.date);
      if (Number.isNaN(dt.getTime()) || q.score > q.total) continue;
      const key = `${dt.toISOString()}|${q.total}|${q.score}`;
      if (quizKeys.has(key)) {
        skippedDuplicates++;
        continue;
      }
      quizKeys.add(key);
      await supabase.from("quiz_attempts").insert({
        user_id: auth.userId,
        quiz_type: q.difficulty === "Mixed" ? "mixed" : "standard",
        difficulty: q.difficulty,
        status: "completed",
        total_questions: q.total,
        correct_answers: q.score,
        incorrect_answers: q.total - q.score,
        score_percentage: calculateScorePercentage(q.score, q.total),
        time_taken: 0,
        started_at: dt.toISOString(),
        completed_at: dt.toISOString()
      });
      quizzesImported++;
    }

    if (parsed.data.theme) {
      await supabase
        .from("user_settings")
        .upsert({ user_id: auth.userId, theme: parsed.data.theme }, { onConflict: "user_id" });
    }

    await supabase.from("user_activity").insert({
      user_id: auth.userId,
      activity_type: "legacy_migration_completed",
      metadata: { learnedImported, bookmarksImported, quizzesImported, skippedDuplicates }
    });

    revalidatePath(ROUTES.dashboard);
    revalidatePath(ROUTES.vocabulary);
    revalidatePath(ROUTES.bookmarks);
    revalidatePath(ROUTES.progress);
    return {
      ok: true,
      data: { learnedImported, bookmarksImported, quizzesImported, skippedDuplicates },
      message: `Imported ${learnedImported} learned words, ${bookmarksImported} bookmarks, and ${quizzesImported} quiz attempts (${skippedDuplicates} duplicates skipped).`
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Migration failed." };
  }
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(ROUTES.login);
}

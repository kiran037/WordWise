import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { calculateLearningStreak, calculateScorePercentage } from "@/lib/utils/learning";
import {
  getVisibleCategoriesWithProgress,
  getWordOfTheDayForUser,
  type CategorySummary,
  type EnrichedVocabularyWord
} from "@/services/vocabulary.service";
import type {
  QuizAttemptRow,
  UserActivityRow,
  UserSettingsRow,
  VocabularyWordRow
} from "@/types/database";

export interface DailyActivityPoint {
  date: string;
  label: string;
  count: number;
}

export interface StudentDashboardData {
  totalWords: number;
  learnedCount: number;
  bookmarkedCount: number;
  quizzesCompleted: number;
  averageAccuracy: number;
  highestAccuracy: number;
  totalStudySeconds: number;
  currentStreak: number;
  dailyGoal: number;
  learnedToday: number;
  wordOfTheDay: EnrichedVocabularyWord | null;
  categories: CategorySummary[];
  recommendedWords: VocabularyWordRow[];
  recentQuizzes: QuizAttemptRow[];
  recentActivity: UserActivityRow[];
  weeklyActivity: DailyActivityPoint[];
  settings: UserSettingsRow | null;
}

export async function getStudentDashboardData(userId: string): Promise<StudentDashboardData> {
  const supabase = await createSupabaseServerClient();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [
    { count: totalWords },
    { data: progressRows },
    { count: bookmarkedCount },
    { data: quizRows },
    { data: activityRows },
    { data: settingsRow },
    wordOfTheDay,
    categories,
    { data: publishedSample }
  ] = await Promise.all([
    supabase
      .from("vocabulary_words")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase
      .from("user_progress")
      .select("word_id, is_learned, last_reviewed_at, updated_at")
      .eq("user_id", userId),
    supabase
      .from("bookmarks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabase
      .from("quiz_attempts")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(50),
    supabase
      .from("user_activity")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
    getWordOfTheDayForUser(userId),
    getVisibleCategoriesWithProgress(userId),
    supabase
      .from("vocabulary_words")
      .select("*")
      .eq("status", "published")
      .order("word")
      .limit(20)
  ]);

  const progress = progressRows ?? [];
  const learnedIds = new Set(
    progress.filter((p) => p.is_learned).map((p) => p.word_id as string)
  );
  const learnedToday = progress.filter(
    (p) => p.is_learned && typeof p.updated_at === "string" && p.updated_at.slice(0, 10) === todayStr
  ).length;

  const quizzes = (quizRows ?? []) as QuizAttemptRow[];
  const quizzesCompleted = quizzes.length;
  let averageAccuracy = 0;
  let highestAccuracy = 0;
  let totalStudySeconds = 0;
  if (quizzesCompleted > 0) {
    let sumPct = 0;
    for (const q of quizzes) {
      const pct = Number(q.score_percentage ?? calculateScorePercentage(q.correct_answers, q.total_questions));
      sumPct += pct;
      if (pct > highestAccuracy) highestAccuracy = pct;
      totalStudySeconds += Number(q.time_taken ?? 0);
    }
    averageAccuracy = Math.round((sumPct / quizzesCompleted) * 10) / 10;
  }

  const activities = (activityRows ?? []) as UserActivityRow[];
  const allTimestamps: string[] = [
    ...activities.map((a) => a.created_at),
    ...quizzes.map((q) => q.completed_at).filter((d): d is string => Boolean(d)),
    ...progress
      .map((p) => (p.last_reviewed_at ?? p.updated_at) as string | null)
      .filter((d): d is string => Boolean(d))
  ];
  const currentStreak = calculateLearningStreak(allTimestamps);

  // Build real 7-day activity histogram (no fabricated values)
  const dayCounts = new Map<string, number>();
  for (const ts of allTimestamps) {
    const key = ts.slice(0, 10);
    dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
  }
  const weeklyActivity: DailyActivityPoint[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - offset);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    weeklyActivity.push({ date: key, label, count: dayCounts.get(key) ?? 0 });
  }

  // Recommend unlearned words from published vocabulary
  const recommendedWords = ((publishedSample ?? []) as VocabularyWordRow[])
    .filter((w) => !learnedIds.has(w.id))
    .slice(0, 4);

  const settings = (settingsRow as UserSettingsRow | null) ?? null;

  return {
    totalWords: totalWords ?? 0,
    learnedCount: learnedIds.size,
    bookmarkedCount: bookmarkedCount ?? 0,
    quizzesCompleted,
    averageAccuracy,
    highestAccuracy,
    totalStudySeconds,
    currentStreak,
    dailyGoal: settings?.daily_goal ?? 5,
    learnedToday,
    wordOfTheDay,
    categories,
    recommendedWords,
    recentQuizzes: quizzes.slice(0, 5),
    recentActivity: activities.slice(0, 6),
    weeklyActivity,
    settings
  };
}

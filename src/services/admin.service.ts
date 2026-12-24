import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission } from "@/lib/permissions/rbac";
import type { AuthContext } from "@/types/rbac";
import type {
  AdminAuditLogRow,
  FeedbackRow,
  PlatformSettingRow,
  ProfileRow,
  QuizAttemptRow,
  VocabularyCategoryRow,
  VocabularyWordRow
} from "@/types/database";

export interface AdminUserSummary extends ProfileRow {
  roles: string[];
  learnedCount: number;
  quizCount: number;
}

export async function getAdminOverviewMetrics() {
  const supabase = await createSupabaseServerClient();

  const [
    { count: totalUsers },
    { count: activeStudents },
    { count: totalWords },
    { count: publishedWords },
    { count: totalCategories },
    { count: totalQuizAttempts },
    { count: openFeedback },
    { data: recentUsers },
    { data: recentAudit },
    { data: learnedRows },
    { data: bookmarkRows },
    { data: quizRows }
  ] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("account_status", "active"),
    supabase.from("vocabulary_words").select("id", { count: "exact", head: true }),
    supabase
      .from("vocabulary_words")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase.from("vocabulary_categories").select("id", { count: "exact", head: true }),
    supabase
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed"),
    supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase
      .from("profiles")
      .select("id, full_name, email, account_status, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("user_progress")
      .select("word_id, vocabulary_words(word)")
      .eq("is_learned", true)
      .limit(500),
    supabase.from("bookmarks").select("word_id, vocabulary_words(word)").limit(500),
    supabase
      .from("quiz_attempts")
      .select("score_percentage, completed_at")
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(200)
  ]);

  const countTop = (rows: unknown[] | null) => {
    const map = new Map<string, number>();
    for (const r of rows ?? []) {
      const rec = r as { vocabulary_words?: { word?: string } | { word?: string }[] | null };
      const rel = rec.vocabulary_words;
      const word = Array.isArray(rel) ? rel[0]?.word : rel?.word;
      if (word) map.set(word, (map.get(word) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  };

  const completedQuizzes = quizRows ?? [];
  const avgScore =
    completedQuizzes.length > 0
      ? Math.round(
          (completedQuizzes.reduce((acc, q) => acc + Number(q.score_percentage ?? 0), 0) /
            completedQuizzes.length) *
            10
        ) / 10
      : 0;

  return {
    totalUsers: totalUsers ?? 0,
    activeStudents: activeStudents ?? 0,
    totalWords: totalWords ?? 0,
    publishedWords: publishedWords ?? 0,
    totalCategories: totalCategories ?? 0,
    totalQuizAttempts: totalQuizAttempts ?? 0,
    openFeedback: openFeedback ?? 0,
    averageQuizScore: avgScore,
    recentUsers: (recentUsers ?? []) as Pick<
      ProfileRow,
      "id" | "full_name" | "email" | "account_status" | "created_at"
    >[],
    recentActivity: (recentAudit ?? []) as AdminAuditLogRow[],
    mostLearnedWords: countTop(learnedRows),
    mostBookmarkedWords: countTop(bookmarkRows)
  };
}

export async function listAdminUsers(search?: string, statusFilter?: string): Promise<AdminUserSummary[]> {
  const supabase = await createSupabaseServerClient();
  const [{ data: profiles }, { data: roleRows }, { data: progressRows }, { data: quizRows }] =
    await Promise.all([
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("user_id, roles(name)"),
      supabase.from("user_progress").select("user_id").eq("is_learned", true),
      supabase.from("quiz_attempts").select("user_id").eq("status", "completed")
    ]);

  const roleMap = new Map<string, string[]>();
  for (const r of roleRows ?? []) {
    const uid = r.user_id as string;
    const rel = r.roles as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(rel) ? rel[0]?.name : rel?.name;
    if (name) {
      const list = roleMap.get(uid) ?? [];
      list.push(name);
      roleMap.set(uid, list);
    }
  }
  const learnedMap = new Map<string, number>();
  for (const p of progressRows ?? []) {
    const uid = p.user_id as string;
    learnedMap.set(uid, (learnedMap.get(uid) ?? 0) + 1);
  }
  const quizMap = new Map<string, number>();
  for (const q of quizRows ?? []) {
    const uid = q.user_id as string;
    quizMap.set(uid, (quizMap.get(uid) ?? 0) + 1);
  }

  let users: AdminUserSummary[] = ((profiles ?? []) as ProfileRow[]).map((p) => ({
    ...p,
    roles: roleMap.get(p.id) ?? ["student"],
    learnedCount: learnedMap.get(p.id) ?? 0,
    quizCount: quizMap.get(p.id) ?? 0
  }));

  if (statusFilter && statusFilter !== "all") {
    users = users.filter((u) => u.account_status === statusFilter);
  }
  const q = search?.trim().toLowerCase();
  if (q) {
    users = users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roles.some((r) => r.includes(q))
    );
  }
  return users;
}

export async function listAdminVocabulary(): Promise<
  Array<VocabularyWordRow & { categoryName: string }>
> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("vocabulary_words")
    .select("*, vocabulary_categories(name)")
    .order("word");

  return (data ?? []).map((row) => {
    const rec = row as VocabularyWordRow & { vocabulary_categories?: { name?: string } | null };
    return {
      ...rec,
      categoryName: rec.vocabulary_categories?.name ?? "Uncategorized"
    };
  });
}

export async function listAdminCategories(): Promise<
  Array<VocabularyCategoryRow & { wordCount: number }>
> {
  const supabase = await createSupabaseServerClient();
  const [{ data: categories }, { data: words }] = await Promise.all([
    supabase.from("vocabulary_categories").select("*").order("name"),
    supabase.from("vocabulary_words").select("category_id")
  ]);

  const counts = new Map<string, number>();
  for (const w of words ?? []) {
    const cid = w.category_id as string;
    counts.set(cid, (counts.get(cid) ?? 0) + 1);
  }
  return ((categories ?? []) as VocabularyCategoryRow[]).map((c) => ({
    ...c,
    wordCount: counts.get(c.id) ?? 0
  }));
}

export async function listFeedbackForAdmin(): Promise<FeedbackRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("feedback")
    .select("*")
    .order("created_at", { ascending: false });
  return (data ?? []) as FeedbackRow[];
}

export async function listAuditLogsForSuperAdmin(auth: AuthContext): Promise<AdminAuditLogRow[]> {
  if (!hasPermission(auth, "audit:read")) return [];
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []) as AdminAuditLogRow[];
}

export async function listPlatformSettings(): Promise<PlatformSettingRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("platform_settings").select("*").order("key");
  return (data ?? []) as PlatformSettingRow[];
}

export async function listQuizAnalytics() {
  const supabase = await createSupabaseServerClient();
  const [{ data: attempts }, { data: questions }] = await Promise.all([
    supabase
      .from("quiz_attempts")
      .select("id, difficulty, quiz_type, total_questions, correct_answers, score_percentage, time_taken, completed_at")
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(200),
    supabase
      .from("quiz_questions")
      .select("word_id, question_type, is_correct, vocabulary_words(word)")
      .not("is_correct", "is", null)
      .limit(1000)
  ]);

  const list = (attempts ?? []) as Partial<QuizAttemptRow>[];
  const avgScore =
    list.length > 0
      ? Math.round(
          (list.reduce((s, a) => s + Number(a.score_percentage ?? 0), 0) / list.length) * 10
        ) / 10
      : 0;

  // Identify words with lowest accuracy
  const wordStats = new Map<string, { word: string; total: number; wrong: number }>();
  for (const q of questions ?? []) {
    const rec = q as {
      word_id: string | null;
      is_correct: boolean | null;
      vocabulary_words?: { word?: string } | { word?: string }[] | null;
    };
    if (!rec.word_id) continue;
    const rel = rec.vocabulary_words;
    const label = Array.isArray(rel) ? rel[0]?.word : rel?.word;
    if (!label) continue;
    const entry = wordStats.get(rec.word_id) ?? { word: label, total: 0, wrong: 0 };
    entry.total += 1;
    if (rec.is_correct === false) entry.wrong += 1;
    wordStats.set(rec.word_id, entry);
  }

  const challengingWords = Array.from(wordStats.values())
    .map((s) => ({ ...s, accuracy: Math.round(((s.total - s.wrong) / s.total) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 8);

  return {
    totalCompleted: list.length,
    averageScore: avgScore,
    challengingWords,
    recentAttempts: list.slice(0, 15)
  };
}

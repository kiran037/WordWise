import Link from "next/link";
import { requireAuth } from "@/lib/permissions/rbac";
import { getVisibleCategoriesWithProgress } from "@/services/vocabulary.service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { QuizSetupForm } from "@/features/student/quiz-client";
import { Badge, Card } from "@/components/ui/primitives";
import type { QuizAttemptRow } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function QuizSetupPage({
  searchParams
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [categories, { data: recentRows }] = await Promise.all([
    getVisibleCategoriesWithProgress(auth.userId),
    supabase
      .from("quiz_attempts")
      .select("*")
      .eq("user_id", auth.userId)
      .order("started_at", { ascending: false })
      .limit(5)
  ]);

  const recent = (recentRows ?? []) as QuizAttemptRow[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Interactive Quiz</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure a custom quiz across 6 question formats with secure server-side grading.
        </p>
      </div>

      <QuizSetupForm
        categories={categories}
        defaultSource={params.source === "bookmarks" ? "bookmarks" : "all"}
      />

      {recent.length > 0 ? (
        <Card className="p-6">
          <h2 className="text-base font-bold">Recent Attempts</h2>
          <div className="mt-4 space-y-2">
            {recent.map((r) => (
              <Link
                key={r.id}
                href={r.status === "completed" ? `/quiz/results/${r.id}` : `/quiz/${r.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 px-4 py-3 text-sm hover:bg-muted"
              >
                <div>
                  <span className="font-semibold">
                    {r.difficulty} · {r.total_questions} questions
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {new Date(r.completed_at ?? r.started_at).toLocaleString()}
                  </span>
                </div>
                <Badge
                  variant={
                    r.status === "in_progress"
                      ? "primary"
                      : Number(r.score_percentage) >= 80
                        ? "success"
                        : Number(r.score_percentage) >= 50
                          ? "warning"
                          : "danger"
                  }
                >
                  {r.status === "in_progress"
                    ? "Resume Quiz"
                    : `${r.correct_answers}/${r.total_questions} (${Math.round(Number(r.score_percentage))}%)`}
                </Badge>
              </Link>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

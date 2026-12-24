import Link from "next/link";
import { BarChart3, CheckCircle2, Flame, Target, Trophy } from "lucide-react";
import { requireAuth } from "@/lib/permissions/rbac";
import { getStudentDashboardData } from "@/services/student.service";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, ProgressBar } from "@/components/ui/primitives";
import { ActivityBarChart, ScoreTrendChart } from "@/components/shared/svg-charts";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const auth = await requireAuth();
  const data = await getStudentDashboardData(auth.userId);

  const trendPoints = data.recentQuizzes
    .slice()
    .reverse()
    .map((q, i) => ({
      label: `#${i + 1}`,
      value: Number(q.score_percentage),
      detail: `${q.difficulty}: ${q.correct_answers}/${q.total_questions} (${Math.round(Number(q.score_percentage))}%)`
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Progress &amp; Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          All charts and metrics are calculated from your actual Supabase learning activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Words Learned", val: `${data.learnedCount}/${data.totalWords}`, icon: CheckCircle2 },
          { label: "Quizzes Completed", val: data.quizzesCompleted, icon: Target },
          {
            label: "Average Accuracy",
            val: data.quizzesCompleted > 0 ? `${data.averageAccuracy}%` : "—",
            icon: BarChart3
          },
          {
            label: "Streak / Best",
            val: `${data.currentStreak}d / ${data.quizzesCompleted > 0 ? `${Math.round(data.highestAccuracy)}%` : "—"}`,
            icon: data.currentStreak > 0 ? Flame : Trophy
          }
        ].map(({ label, val, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">{label}</span>
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-extrabold tabular-nums">{val}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quiz Accuracy Over Time</CardTitle>
            <CardDescription>Recent completed quiz attempts</CardDescription>
          </CardHeader>
          <CardContent>
            {trendPoints.length > 0 ? (
              <ScoreTrendChart points={trendPoints} />
            ) : (
              <EmptyState
                icon={<BarChart3 className="h-5 w-5" />}
                title="No quiz history yet"
                description="Your score trend chart appears automatically once you complete a quiz."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Category-Wise Progress</CardTitle>
            <CardDescription>Learned words per vocabulary category</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.categories.map((c) => {
              const pct = c.wordCount > 0 ? Math.round((c.learnedCount / c.wordCount) * 100) : 0;
              return (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{c.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {c.learnedCount}/{c.wordCount} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>7-Day Activity</CardTitle>
          <CardDescription>Learning, bookmarking, and quiz completions per day (UTC)</CardDescription>
        </CardHeader>
        <CardContent>
          <ActivityBarChart data={data.weeklyActivity} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quiz History</CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentQuizzes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No completed quizzes recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Difficulty</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2 pr-4">Accuracy</th>
                    <th className="py-2">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.recentQuizzes.map((q) => (
                    <tr key={q.id}>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {q.completed_at ? new Date(q.completed_at).toLocaleString() : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge>{q.difficulty}</Badge>
                      </td>
                      <td className="py-3 pr-4 font-semibold tabular-nums">
                        {q.correct_answers}/{q.total_questions}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            Number(q.score_percentage) >= 80
                              ? "success"
                              : Number(q.score_percentage) >= 50
                                ? "warning"
                                : "danger"
                          }
                        >
                          {Math.round(Number(q.score_percentage))}%
                        </Badge>
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/quiz/results/${q.id}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

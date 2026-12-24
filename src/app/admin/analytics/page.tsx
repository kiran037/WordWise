import { requirePermission } from "@/lib/permissions/rbac";
import { getAdminOverviewMetrics, listQuizAnalytics } from "@/services/admin.service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ScoreTrendChart } from "@/components/shared/svg-charts";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requirePermission("analytics:read");
  const [overview, quiz] = await Promise.all([getAdminOverviewMetrics(), listQuizAnalytics()]);

  const points = quiz.recentAttempts
    .slice()
    .reverse()
    .map((q, i) => ({
      label: `#${i + 1}`,
      value: Number(q.score_percentage ?? 0)
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Platform Analytics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Live adoption, content coverage, and quiz accuracy trends.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Active Students</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{overview.activeStudents}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Published Words</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">
            {overview.publishedWords}/{overview.totalWords}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Avg Quiz Accuracy</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">
            {quiz.totalCompleted > 0 ? `${quiz.averageScore}%` : "—"}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Quiz Score Trend</CardTitle>
        </CardHeader>
        <CardContent>
          {points.length > 0 ? (
            <ScoreTrendChart points={points} />
          ) : (
            <p className="text-sm text-muted-foreground">No completed quizzes yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

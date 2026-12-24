import { requirePermission } from "@/lib/permissions/rbac";
import { listQuizAnalytics } from "@/services/admin.service";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AdminQuizzesPage() {
  await requirePermission("analytics:read");
  const data = await listQuizAnalytics();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Quiz Performance &amp; Quality</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Aggregated quiz results without exposing private student personal data.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Total Completed Quizzes</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{data.totalCompleted}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Platform Average Accuracy</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">
            {data.totalCompleted > 0 ? `${data.averageScore}%` : "—"}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Most Challenging Words (Lowest Quiz Accuracy)</CardTitle>
        </CardHeader>
        <CardContent>
          {data.challengingWords.length === 0 ? (
            <p className="text-sm text-muted-foreground">No answered quiz questions recorded yet.</p>
          ) : (
            <div className="space-y-2 text-sm">
              {data.challengingWords.map((w) => (
                <div key={w.word} className="flex items-center justify-between rounded-lg border px-4 py-2.5">
                  <span className="font-semibold">{w.word}</span>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-muted-foreground">
                      {w.wrong} wrong / {w.total} attempts
                    </span>
                    <Badge variant={w.accuracy < 50 ? "danger" : w.accuracy < 75 ? "warning" : "success"}>
                      {w.accuracy}%
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

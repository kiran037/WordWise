import Link from "next/link";
import { BookOpen, ClipboardList, FolderKanban, MessageSquare, Users } from "lucide-react";
import { requirePermission } from "@/lib/permissions/rbac";
import { getAdminOverviewMetrics } from "@/services/admin.service";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requirePermission("admin:dashboard");
  const m = await getAdminOverviewMetrics();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          Operations Console
        </p>
        <h1 className="font-display mt-1 text-4xl leading-none text-foreground sm:text-5xl">
          Admin Dashboard
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Live platform metrics sourced directly from Supabase PostgreSQL.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Total Users", val: m.totalUsers, sub: `${m.activeStudents} active`, icon: Users },
          {
            label: "Vocabulary Words",
            val: m.totalWords,
            sub: `${m.publishedWords} published`,
            icon: BookOpen
          },
          { label: "Categories", val: m.totalCategories, sub: "Active topics", icon: FolderKanban },
          {
            label: "Quiz Attempts",
            val: m.totalQuizAttempts,
            sub: `Avg ${m.averageQuizScore}%`,
            icon: ClipboardList
          },
          { label: "Open Feedback", val: m.openFeedback, sub: "Needs review", icon: MessageSquare }
        ].map(({ label, val, sub, icon: Icon }) => (
          <Card key={label} className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>{label}</span>
              <Icon className="h-4 w-4 text-primary" />
            </div>
            <p className="font-display mt-2 text-4xl leading-none text-foreground tabular-nums">
              {val}
            </p>
            <p className="text-[11px] text-muted-foreground">{sub}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Registrations</CardTitle>
            <Link href="/admin/users" className="text-xs font-semibold text-primary hover:underline">
              Manage Users
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {m.recentUsers.length === 0 ? (
              <p className="text-xs text-muted-foreground">No registered users yet.</p>
            ) : (
              m.recentUsers.map((u) => (
                <Link
                  key={u.id}
                  href={`/admin/users/${u.id}`}
                  className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs hover:bg-muted"
                >
                  <div>
                    <p className="font-semibold">{u.full_name || "Learner"}</p>
                    <p className="text-muted-foreground">{u.email}</p>
                  </div>
                  <Badge variant={u.account_status === "active" ? "success" : "danger"}>
                    {u.account_status}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Most Learned &amp; Bookmarked</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="mb-2 font-bold uppercase text-muted-foreground">Most Learned</p>
              {m.mostLearnedWords.length === 0 ? (
                <p className="text-muted-foreground">No learning data yet.</p>
              ) : (
                m.mostLearnedWords.map((w) => (
                  <div key={w.word} className="flex justify-between py-1">
                    <span className="font-medium">{w.word}</span>
                    <span className="tabular-nums text-muted-foreground">{w.count}</span>
                  </div>
                ))
              )}
            </div>
            <div>
              <p className="mb-2 font-bold uppercase text-muted-foreground">Most Bookmarked</p>
              {m.mostBookmarkedWords.length === 0 ? (
                <p className="text-muted-foreground">No bookmarks yet.</p>
              ) : (
                m.mostBookmarkedWords.map((w) => (
                  <div key={w.word} className="flex justify-between py-1">
                    <span className="font-medium">{w.word}</span>
                    <span className="tabular-nums text-muted-foreground">{w.count}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

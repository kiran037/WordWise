import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { hasRole, requirePermission } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { RoleToggleButton, UserStatusButton } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission("users:read");
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const [{ data: profile }, { data: roleRows }, { data: quizzes }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("roles(name)").eq("user_id", id),
    supabase
      .from("quiz_attempts")
      .select("id, difficulty, correct_answers, total_questions, score_percentage, completed_at")
      .eq("user_id", id)
      .order("completed_at", { ascending: false })
      .limit(10)
  ]);

  if (!profile) notFound();
  const roles = (roleRows ?? [])
    .map((r) => {
      const rel = r.roles as { name?: string } | { name?: string }[] | null;
      return Array.isArray(rel) ? rel[0]?.name : rel?.name;
    })
    .filter((v): v is string => Boolean(v));

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Users
      </Link>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{profile.full_name || "Learner"}</h1>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge variant={profile.account_status === "active" ? "success" : "danger"}>
                {profile.account_status}
              </Badge>
              {roles.map((r) => (
                <Badge key={r} variant={r === "super_admin" ? "violet" : "primary"}>
                  {r}
                </Badge>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Joined: {new Date(profile.created_at).toLocaleString()}
            </p>
          </div>
          <UserStatusButton userId={profile.id} currentStatus={profile.account_status} />
        </div>

        {hasRole(auth, "super_admin") ? (
          <div className="mt-6 border-t pt-4">
            <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">
              Role Management (Super Admin Only)
            </p>
            <div className="flex flex-wrap gap-2">
              <RoleToggleButton userId={profile.id} roleName="admin" hasRole={roles.includes("admin")} />
              <RoleToggleButton
                userId={profile.id}
                roleName="super_admin"
                hasRole={roles.includes("super_admin")}
              />
            </div>
          </div>
        ) : null}
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold">Recent Quiz History</h2>
        {(quizzes ?? []).length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No quizzes recorded.</p>
        ) : (
          <div className="mt-3 space-y-2 text-xs">
            {(quizzes ?? []).map((q) => (
              <div key={q.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
                <span>
                  {q.difficulty} · {q.correct_answers}/{q.total_questions}
                </span>
                <Badge>{Math.round(Number(q.score_percentage))}%</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

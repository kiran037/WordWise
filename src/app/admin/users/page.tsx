import Link from "next/link";
import { requirePermission } from "@/lib/permissions/rbac";
import { listAdminUsers } from "@/services/admin.service";
import { Badge, Card, Input, Select } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { UserStatusButton } from "@/features/admin/admin-clients";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({
  searchParams
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requirePermission("users:read");
  const params = await searchParams;
  const users = await listAdminUsers(params.q, params.status);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">User Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {users.length} accounts found. Role elevation is restricted to Super Admin.
        </p>
      </div>

      <Card className="p-4">
        <form method="GET" action="/admin/users" className="grid gap-3 sm:grid-cols-4">
          <Input name="q" defaultValue={params.q ?? ""} placeholder="Search name, email, role..." className="sm:col-span-2" />
          <Select name="status" defaultValue={params.status ?? "all"}>
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
          <button type="submit" className={cn(buttonVariants())}>
            Filter
          </button>
        </form>
      </Card>

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Roles</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Progress</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-4">
                  <Link href={`/admin/users/${u.id}`} className="font-semibold hover:text-primary">
                    {u.full_name || "Learner"}
                  </Link>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap gap-1">
                    {u.roles.map((r) => (
                      <Badge key={r} variant={r === "super_admin" ? "violet" : r === "admin" ? "primary" : "neutral"}>
                        {r}
                      </Badge>
                    ))}
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <Badge variant={u.account_status === "active" ? "success" : "danger"}>
                    {u.account_status}
                  </Badge>
                </td>
                <td className="py-3 pr-4 text-xs tabular-nums text-muted-foreground">
                  {u.learnedCount} words · {u.quizCount} quizzes
                </td>
                <td className="py-3">
                  <UserStatusButton userId={u.id} currentStatus={u.account_status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

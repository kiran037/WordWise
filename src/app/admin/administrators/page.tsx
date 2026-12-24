import { requireRole } from "@/lib/permissions/rbac";
import { listAdminUsers } from "@/services/admin.service";
import { Badge, Card } from "@/components/ui/primitives";
import { RoleToggleButton } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function AdministratorsPage() {
  await requireRole("super_admin");
  const users = await listAdminUsers();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Administrator Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Promote eligible users to Admin or revoke privileges. The last active Super Admin is
          protected by a PostgreSQL trigger.
        </p>
      </div>

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">Current Roles</th>
              <th className="py-2">Super Admin Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => {
              const isAdmin = u.roles.includes("admin");
              const isSA = u.roles.includes("super_admin");
              return (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{u.full_name || "Learner"}</p>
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
                  <td className="py-3">
                    <div className="flex flex-wrap gap-2">
                      <RoleToggleButton userId={u.id} roleName="admin" hasRole={isAdmin} />
                      <RoleToggleButton userId={u.id} roleName="super_admin" hasRole={isSA} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

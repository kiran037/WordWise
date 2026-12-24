import { requireRole } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@/components/ui/primitives";
import { PermissionToggleCheckbox } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function PermissionsMatrixPage() {
  await requireRole("super_admin");
  const supabase = await createSupabaseServerClient();
  const [{ data: roles }, { data: perms }, { data: rolePerms }] = await Promise.all([
    supabase.from("roles").select("id, name").order("name"),
    supabase.from("permissions").select("id, name, description").order("name"),
    supabase.from("role_permissions").select("role_id, permission_id")
  ]);

  const activeSet = new Set(
    (rolePerms ?? []).map((rp) => `${rp.role_id}|${rp.permission_id}`)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Permission Matrix</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Toggle granular permissions per role. Changes persist to PostgreSQL and are logged.
        </p>
      </div>

      <Card className="overflow-x-auto p-4">
        <table className="w-full text-left text-xs">
          <thead className="border-b uppercase text-muted-foreground">
            <tr>
              <th className="py-2 pr-4">Permission</th>
              {(roles ?? []).map((r) => (
                <th key={r.id} className="px-4 py-2 text-center">
                  {r.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {(perms ?? []).map((p) => (
              <tr key={p.id}>
                <td className="py-2.5 pr-4">
                  <p className="font-mono font-bold">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">{p.description}</p>
                </td>
                {(roles ?? []).map((r) => (
                  <td key={`${p.id}-${r.id}`} className="px-4 py-2.5 text-center">
                    <PermissionToggleCheckbox
                      roleId={r.id as string}
                      permissionId={p.id as string}
                      initialEnabled={activeSet.has(`${r.id}|${p.id}`)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

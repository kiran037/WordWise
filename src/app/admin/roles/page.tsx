import Link from "next/link";
import { requireRole } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  await requireRole("super_admin");
  const supabase = await createSupabaseServerClient();
  const [{ data: roles }, { data: rolePerms }] = await Promise.all([
    supabase.from("roles").select("*").order("name"),
    supabase.from("role_permissions").select("role_id, permissions(name)")
  ]);

  const map = new Map<string, string[]>();
  for (const rp of rolePerms ?? []) {
    const rid = rp.role_id as string;
    const rel = rp.permissions as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(rel) ? rel[0]?.name : rel?.name;
    if (name) {
      const list = map.get(rid) ?? [];
      list.push(name);
      map.set(rid, list);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Roles Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Effective permissions assigned to each WordWise role.
          </p>
        </div>
        <Link href="/admin/permissions" className="text-sm font-semibold text-primary hover:underline">
          Edit Permission Matrix →
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {(roles ?? []).map((r) => {
          const perms = map.get(r.id as string) ?? [];
          return (
            <Card key={r.id} className="p-5">
              <Badge variant={r.name === "super_admin" ? "violet" : r.name === "admin" ? "primary" : "neutral"}>
                {r.name}
              </Badge>
              <p className="mt-2 text-xs text-muted-foreground">{r.description}</p>
              <p className="mt-4 text-[11px] font-bold uppercase text-muted-foreground">
                {perms.length} Permissions
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {perms.map((p) => (
                  <span key={p} className="rounded bg-muted px-2 py-0.5 font-mono text-[10px]">
                    {p}
                  </span>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

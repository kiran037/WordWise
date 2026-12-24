import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { requirePermission } from "@/lib/permissions/rbac";
import { listAdminUsers, listAuditLogsForSuperAdmin } from "@/services/admin.service";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function SecurityOverviewPage() {
  const auth = await requirePermission("audit:read");
  const [users, logs] = await Promise.all([
    listAdminUsers(),
    listAuditLogsForSuperAdmin(auth)
  ]);

  const superAdmins = users.filter((u) => u.roles.includes("super_admin")).length;
  const admins = users.filter((u) => u.roles.includes("admin")).length;
  const suspended = users.filter((u) => u.account_status === "suspended").length;
  const roleEvents = logs.filter((l) => l.action.includes("ROLE") || l.action.includes("PERMISSION"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Security Oversight</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Privilege summary, suspended accounts, and security-sensitive audit events.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Super Admins</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{superAdmins}</p>
          <p className="text-[11px] text-muted-foreground">Last-account trigger active in DB</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Admins</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{admins}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Suspended Accounts</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{suspended}</p>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="h-4 w-4 text-primary" /> Recent Privilege Changes
          </h2>
          <Link href="/admin/audit-logs" className="text-xs font-semibold text-primary hover:underline">
            All Audit Logs
          </Link>
        </div>
        {roleEvents.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">No role or permission changes recorded.</p>
        ) : (
          <div className="mt-3 space-y-2 text-xs">
            {roleEvents.slice(0, 10).map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
                <Badge variant="violet">{ev.action}</Badge>
                <span className="font-mono text-muted-foreground">
                  {ev.target_type}:{ev.target_id.slice(0, 8)}
                </span>
                <span className="text-muted-foreground">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

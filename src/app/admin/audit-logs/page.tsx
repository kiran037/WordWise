import { requirePermission } from "@/lib/permissions/rbac";
import { listAuditLogsForSuperAdmin } from "@/services/admin.service";
import { Badge, Card } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  const auth = await requirePermission("audit:read");
  const logs = await listAuditLogsForSuperAdmin(auth);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Immutable Audit Logs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Append-only administrative event log readable strictly by Super Admins.
        </p>
      </div>

      <Card className="overflow-x-auto p-4">
        {logs.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No audit events recorded yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2 pr-4">Actor ID</th>
                <th className="py-2">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-muted-foreground">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4">
                    <Badge variant="primary">{l.action}</Badge>
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {l.target_type}:{l.target_id.slice(0, 8)}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-muted-foreground">
                    {l.actor_user_id ? l.actor_user_id.slice(0, 8) : "system"}
                  </td>
                  <td className="py-2.5 font-mono text-muted-foreground">
                    {JSON.stringify(l.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

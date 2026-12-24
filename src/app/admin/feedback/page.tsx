import { requirePermission } from "@/lib/permissions/rbac";
import { listFeedbackForAdmin } from "@/services/admin.service";
import { Badge, Card } from "@/components/ui/primitives";
import { FeedbackStatusControl } from "@/features/admin/admin-clients";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  await requirePermission("feedback:manage");
  const feedback = await listFeedbackForAdmin();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Feedback Management</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Internal notes remain strictly private to authorized administrators.
        </p>
      </div>

      {feedback.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No feedback submissions yet.
        </Card>
      ) : (
        <div className="space-y-4">
          {feedback.map((f) => (
            <Card key={f.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">{f.subject}</h2>
                <Badge
                  variant={
                    f.status === "resolved" ? "success" : f.status === "open" ? "warning" : "neutral"
                  }
                >
                  {f.status}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{f.message}</p>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Submitted {new Date(f.created_at).toLocaleString()}
              </p>
              <FeedbackStatusControl
                feedbackId={f.id}
                initialStatus={f.status}
                initialNotes={f.internal_notes ?? ""}
              />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DailyPlanClient } from "@/features/ai/ai-tools-client";

export const dynamic = "force-dynamic";

export default async function DailyPlanPage() {
  const auth = await requireAuth();
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: plan } = await supabase
    .from("daily_learning_plans")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("plan_date", today)
    .maybeSingle();

  let tasks: Array<{
    id: string;
    task_type: string;
    title: string;
    description: string;
    duration_minutes: number;
    target_href: string;
    is_completed: boolean;
  }> = [];

  if (plan?.id) {
    const { data: taskRows } = await supabase
      .from("daily_learning_tasks")
      .select("*")
      .eq("plan_id", plan.id)
      .order("order_index", { ascending: true });
    tasks = taskRows ?? [];
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">AI Daily Learning Plan</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Realistic daily plan respecting your time limit across vocabulary, revision, quiz, writing, and conversation.
        </p>
      </div>
      <DailyPlanClient
        initialPlan={
          plan
            ? {
                summary: String(plan.summary),
                duration_minutes: Number(plan.duration_minutes),
                difficulty: String(plan.difficulty)
              }
            : null
        }
        initialTasks={tasks}
      />
    </div>
  );
}

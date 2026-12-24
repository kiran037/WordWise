import { hasPermission, requirePermission } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getGeminiBackendStatus } from "@/lib/ai/gemini";
import { listAdminCategories } from "@/services/admin.service";
import { Badge, Card } from "@/components/ui/primitives";
import {
  AiDraftReviewRow,
  AiFeatureConfigRow,
  AiModelConfigForm
} from "@/features/ai/ai-admin-client";

export const dynamic = "force-dynamic";

export default async function AdminAiPage() {
  const auth = await requirePermission("analytics:read");
  const canConfigure = hasPermission(auth, "platform:settings");
  const supabase = await createSupabaseServerClient();
  const aiStatus = await getGeminiBackendStatus();
  const envModel = aiStatus.model;

  const [{ data: logs }, { data: configs }, { data: drafts }, { data: modelSetting }, categories] =
    await Promise.all([
      supabase.from("ai_usage_logs").select("feature, status, input_tokens, output_tokens, estimated_cost_usd, user_id").limit(1000),
      supabase.from("ai_feature_config").select("*").order("feature_key"),
      supabase
        .from("ai_generated_content")
        .select("id, content, created_at")
        .eq("feature", "discovery")
        .eq("review_status", "pending_review")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase.from("platform_settings").select("value").eq("key", "gemini_model").maybeSingle(),
      listAdminCategories()
    ]);

  const rows = logs ?? [];
  const totalRequests = rows.length;
  const successCount = rows.filter((r) => r.status === "success").length;
  const activeUsers = new Set(rows.map((r) => r.user_id).filter(Boolean)).size;
  const totalTokens = rows.reduce((s, r) => s + Number(r.input_tokens ?? 0) + Number(r.output_tokens ?? 0), 0);
  const totalCost = rows.reduce((s, r) => s + Number(r.estimated_cost_usd ?? 0), 0);
  const activeModel = typeof modelSetting?.value === "string" ? modelSetting.value : envModel;

  const byFeature = new Map<string, number>();
  for (const r of rows) {
    const k = String(r.feature);
    byFeature.set(k, (byFeature.get(k) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">AI Usage &amp; Configuration</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor Gemini requests, token consumption, rate limits, and pending AI word drafts.
          </p>
        </div>
        <Badge
          variant={
            aiStatus.state === "available"
              ? "success"
              : aiStatus.state === "unavailable"
                ? "danger"
                : "warning"
          }
        >
          {aiStatus.state === "available"
            ? `Backend Ready · ${aiStatus.model}`
            : aiStatus.state === "unavailable"
              ? "Backend API Offline"
              : "GEMINI_API_KEY Missing"}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Total AI Requests</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{totalRequests}</p>
          <p className="text-[11px] text-muted-foreground">
            {totalRequests > 0 ? `${Math.round((successCount / totalRequests) * 100)}% success` : "No requests yet"}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Active AI Users</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{activeUsers}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Tokens Consumed</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">{totalTokens.toLocaleString()}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-muted-foreground">Estimated Cost (USD)</p>
          <p className="mt-2 text-2xl font-extrabold tabular-nums">${totalCost.toFixed(4)}</p>
        </Card>
      </div>

      {byFeature.size > 0 ? (
        <Card className="p-5">
          <h2 className="text-sm font-bold">Requests by Feature</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs">
            {Array.from(byFeature.entries()).map(([feat, cnt]) => (
              <div key={feat} className="flex justify-between rounded-lg border px-3 py-2">
                <span className="font-mono">{feat}</span>
                <span className="font-bold tabular-nums">{cnt}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {canConfigure ? (
        <Card className="p-6 space-y-4">
          <h2 className="text-base font-bold">Active Gemini Model (Super Admin)</h2>
          <AiModelConfigForm initialModel={activeModel} />
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs">
              <thead className="border-b uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Feature</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Daily Limit / User</th>
                  <th className="py-2 pr-3">Max Input Chars</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {(configs ?? []).map((cfg) => (
                  <AiFeatureConfigRow
                    key={cfg.feature_key as string}
                    cfg={{
                      feature_key: String(cfg.feature_key),
                      label: String(cfg.label),
                      enabled: Boolean(cfg.enabled),
                      daily_limit_per_user: Number(cfg.daily_limit_per_user),
                      max_input_chars: Number(cfg.max_input_chars)
                    }}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <Card className="p-6">
        <h2 className="text-base font-bold">Pending AI-Discovered Word Drafts</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Discovered words are never published to the public library without explicit admin approval.
        </p>
        {(drafts ?? []).length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">No pending drafts.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {(drafts ?? []).map((d) => {
              const c = d.content as { word?: string; meaning?: string; exampleSentence?: string };
              return (
                <div key={d.id} className="space-y-2 rounded-xl border p-4 text-xs">
                  <p className="text-sm font-bold">{c.word}</p>
                  <p className="text-muted-foreground">{c.meaning}</p>
                  <p className="italic text-muted-foreground">{c.exampleSentence}</p>
                  <AiDraftReviewRow draftId={d.id as string} categories={categories} />
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

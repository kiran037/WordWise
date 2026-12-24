import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadConversationMessages, loadUserConversations } from "@/lib/ai/history.server";
import { AiChatClient } from "@/features/ai/ai-chat-client";
import type { LearningLevel } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";

export default async function AiConversationPage({
  searchParams
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [historyRes, prefsRes, selectedRes] = await Promise.all([
    loadUserConversations(auth.userId, "conversation", 30),
    supabase
      .from("ai_user_preferences")
      .select("proficiency_level")
      .eq("user_id", auth.userId)
      .maybeSingle(),
    params.c
      ? loadConversationMessages(auth.userId, params.c, "conversation")
      : Promise.resolve(null)
  ]);

  const activeConversation = selectedRes?.conversation ?? null;
  const initialNotice =
    params.c && selectedRes?.notFound
      ? "That practice session could not be found or you do not have access to it."
      : selectedRes?.error ?? null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Conversational English Practice</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Text-based role-play across 9 realistic scenarios with structured end-of-session feedback.
        </p>
      </div>
      <AiChatClient
        mode="conversation"
        initialConversations={historyRes.items}
        initialHistoryError={historyRes.error}
        initialConversationId={activeConversation?.id}
        initialMessages={selectedRes?.messages ?? []}
        initialNotice={initialNotice}
        initialScenario={activeConversation?.scenario ?? undefined}
        defaultLevel={
          (activeConversation?.learning_level as LearningLevel | undefined) ??
          (prefsRes.data?.proficiency_level as LearningLevel | undefined) ??
          "Intermediate"
        }
      />
    </div>
  );
}

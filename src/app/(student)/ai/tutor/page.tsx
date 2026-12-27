import { requireAuth } from "@/lib/permissions/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loadConversationMessages, loadUserConversations } from "@/lib/ai/history.server";
import { AiChatClient } from "@/features/ai/ai-chat-client";
import type { LearningLevel } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";

export default async function AiTutorPage({
  searchParams
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const auth = await requireAuth();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [historyRes, prefsRes, selectedRes] = await Promise.all([
    loadUserConversations(auth.userId, "tutor", 30),
    supabase
      .from("ai_user_preferences")
      .select("proficiency_level")
      .eq("user_id", auth.userId)
      .maybeSingle(),
    params.c
      ? loadConversationMessages(auth.userId, params.c, "tutor")
      : Promise.resolve(null)
  ]);

  const activeConversation = selectedRes?.conversation ?? null;
  const initialNotice =
    params.c && selectedRes?.notFound
      ? "That conversation could not be found or you do not have access to it."
      : selectedRes?.error ?? null;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
          AI Atelier
        </p>
        <h1 className="font-display mt-1 text-4xl leading-none text-foreground sm:text-5xl">
          AI English Tutor
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Private, persistent conversations tailored to your English proficiency level.
        </p>
      </div>
      <AiChatClient
        mode="tutor"
        initialConversations={historyRes.items}
        initialHistoryError={historyRes.error}
        initialConversationId={activeConversation?.id}
        initialMessages={selectedRes?.messages ?? []}
        initialNotice={initialNotice}
        defaultLevel={
          (activeConversation?.learning_level as LearningLevel | undefined) ??
          (prefsRes.data?.proficiency_level as LearningLevel | undefined) ??
          "Intermediate"
        }
      />
    </div>
  );
}

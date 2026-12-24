import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildMessagePreview,
  isValidUuid,
  type ChatMessageItem,
  type ConversationHistoryItem
} from "@/lib/ai/history";

/**
 * Loads the authenticated user's Saved History list for a given mode with zero N+1 queries.
 * - Fetches metadata for up to 30 most-recent conversations.
 * - Fetches recent messages for those IDs in ONE batch query to build latest-message previews.
 */
export async function loadUserConversations(
  userId: string,
  mode: "tutor" | "conversation",
  limit = 30
): Promise<{ items: ConversationHistoryItem[]; error: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data: convs, error } = await supabase
    .from("ai_conversations")
    .select("id, title, scenario, learning_level, updated_at")
    .eq("user_id", userId)
    .eq("mode", mode)
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) {
    return { items: [], error: "Could not load saved conversations." };
  }
  const rows = convs ?? [];
  if (rows.length === 0) {
    return { items: [], error: null };
  }

  const convIds = rows.map((r) => String(r.id));
  const { data: recentMsgs } = await supabase
    .from("ai_messages")
    .select("conversation_id, content, created_at")
    .eq("user_id", userId)
    .in("conversation_id", convIds)
    .order("created_at", { ascending: false })
    .limit(Math.min(convIds.length * 4, 200));

  const latestByConv = new Map<string, string>();
  for (const m of recentMsgs ?? []) {
    const cid = String(m.conversation_id);
    if (!latestByConv.has(cid)) {
      latestByConv.set(cid, buildMessagePreview(String(m.content)));
    }
  }

  return {
    items: rows.map((r) => {
      const id = String(r.id);
      return {
        id,
        title: String(r.title || "New Conversation"),
        scenario: (r.scenario as string | null) ?? null,
        learning_level: String(r.learning_level || "Intermediate"),
        updated_at: String(r.updated_at || new Date().toISOString()),
        lastMessagePreview: latestByConv.get(id) ?? ""
      };
    }),
    error: null
  };
}

/**
 * Loads one conversation's messages ONLY after verifying UUID format, ownership, and mode.
 */
export async function loadConversationMessages(
  userId: string,
  conversationId: string,
  mode: "tutor" | "conversation"
): Promise<{
  conversation: { id: string; title: string; scenario: string | null; learning_level: string } | null;
  messages: ChatMessageItem[];
  notFound: boolean;
  error: string | null;
}> {
  if (!isValidUuid(conversationId)) {
    return { conversation: null, messages: [], notFound: true, error: null };
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: conv, error: convErr }, { data: msgs, error: msgErr }] = await Promise.all([
    supabase
      .from("ai_conversations")
      .select("id, title, scenario, learning_level, mode")
      .eq("id", conversationId)
      .eq("user_id", userId)
      .eq("mode", mode)
      .maybeSingle(),
    supabase
      .from("ai_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
  ]);

  if (convErr || msgErr) {
    return {
      conversation: null,
      messages: [],
      notFound: false,
      error: "Could not load conversation messages."
    };
  }
  if (!conv) {
    return { conversation: null, messages: [], notFound: true, error: null };
  }

  // Deterministic tie-break if user/assistant ever share the exact millisecond
  const ordered = (msgs ?? []).slice().sort((a, b) => {
    const dt = new Date(String(a.created_at)).getTime() - new Date(String(b.created_at)).getTime();
    if (dt !== 0) return dt;
    if (a.role === b.role) return String(a.id).localeCompare(String(b.id));
    return a.role === "user" ? -1 : 1;
  });

  return {
    conversation: {
      id: String(conv.id),
      title: String(conv.title || "Conversation"),
      scenario: (conv.scenario as string | null) ?? null,
      learning_level: String(conv.learning_level || "Intermediate")
    },
    messages: ordered.map((m) => ({
      id: String(m.id),
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content),
      createdAt: String(m.created_at)
    })),
    notFound: false,
    error: null
  };
}

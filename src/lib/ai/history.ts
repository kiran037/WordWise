/**
 * Shared pure helpers & types for AI Tutor Saved History.
 * Keeps title generation deterministic (zero extra Gemini requests!).
 */

export interface ConversationHistoryItem {
  id: string;
  title: string;
  scenario: string | null;
  learning_level: string;
  updated_at: string;
  lastMessagePreview: string;
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  isNew?: boolean;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Generates a clean, readable title deterministically from the first user prompt.
 */
export function buildConversationTitle(
  message: string,
  mode: "tutor" | "conversation",
  scenario?: string | null
): string {
  if (mode === "conversation" && scenario?.trim()) {
    return `Practice: ${scenario.trim()}`.slice(0, 80);
  }
  const cleaned = message.replace(/\s+/g, " ").trim();
  if (!cleaned) return mode === "conversation" ? "Practice Session" : "New Conversation";
  if (cleaned.length <= 60) return cleaned;
  const sliced = cleaned.slice(0, 58);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

/**
 * Strips light Markdown syntax to produce a clean one-line preview snippet.
 */
export function buildMessagePreview(content: string | null | undefined, maxLen = 90): string {
  if (!content) return "";
  const flat = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (flat.length <= maxLen) return flat;
  return `${flat.slice(0, maxLen - 1).trim()}…`;
}

export function formatHistoryTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

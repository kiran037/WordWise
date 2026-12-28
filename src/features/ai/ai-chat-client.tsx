"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  History,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { AiResponse, AiThinkingIndicator } from "@/components/shared/ai-response";
import { CALM_EASE, SUBTLE_SPRING } from "@/components/shared/motion";
import { Badge, Card, Label, Select } from "@/components/ui/primitives";
import {
  deleteConversationAction,
  getConversationMessagesAction,
  getConversationsAction,
  summarizeConversationAction
} from "@/app/actions/ai";
import {
  buildConversationTitle,
  buildMessagePreview,
  formatHistoryTimestamp,
  type ChatMessageItem,
  type ConversationHistoryItem
} from "@/lib/ai/history";
import { CONVERSATION_SCENARIOS, LEARNING_LEVELS, type LearningLevel } from "@/lib/ai/schemas";
import { cn } from "@/lib/utils";

interface ConversationSummary {
  overallSummary: string;
  grammarFeedback: string[];
  vocabularyFeedback: string[];
  sentenceImprovements: Array<{ original: string; better: string }>;
  naturalExpressions: string[];
  commonMistakes: string[];
}

const TUTOR_SUGGESTIONS = [
  "Explain the difference between 'affect' and 'effect' with examples.",
  "Correct this sentence: 'He go to college yesterday for attend seminar.'",
  "Teach me 3 polite expressions for disagreeing in a meeting.",
  "How do I remember the word 'resilient'?"
];

const NON_RETRYABLE_CODES = new Set([
  "UNAUTHENTICATED",
  "INPUT_TOO_LARGE",
  "FEATURE_DISABLED",
  "UNCONFIGURED",
  "INVALID_INPUT",
  "NOT_FOUND"
]);

function syncConversationUrl(pathname: string, conversationId?: string) {
  if (typeof window === "undefined") return;
  const nextUrl = conversationId ? `${pathname}?c=${encodeURIComponent(conversationId)}` : pathname;
  window.history.replaceState(null, "", nextUrl);
}

export function AiChatClient({
  mode,
  initialConversations,
  initialHistoryError = null,
  initialConversationId,
  initialMessages,
  initialNotice = null,
  initialScenario,
  defaultLevel = "Intermediate"
}: {
  mode: "tutor" | "conversation";
  initialConversations: ConversationHistoryItem[];
  initialHistoryError?: string | null;
  initialConversationId?: string;
  initialMessages: ChatMessageItem[];
  initialNotice?: string | null;
  initialScenario?: string;
  defaultLevel?: LearningLevel;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const [conversations, setConversations] =
    React.useState<ConversationHistoryItem[]>(initialConversations);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [historyError, setHistoryError] = React.useState<string | null>(initialHistoryError);

  const [activeId, setActiveId] = React.useState<string | undefined>(initialConversationId);
  const [messages, setMessages] = React.useState<ChatMessageItem[]>(initialMessages);
  const [loadingConversation, setLoadingConversation] = React.useState(false);

  const [level, setLevel] = React.useState<LearningLevel>(defaultLevel);
  const [scenario, setScenario] = React.useState<string>(initialScenario || CONVERSATION_SCENARIOS[0]);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [summarizing, setSummarizing] = React.useState(false);
  const [summary, setSummary] = React.useState<ConversationSummary | null>(null);
  const [error, setError] = React.useState<string | null>(initialNotice);
  const [errorCode, setErrorCode] = React.useState<string | null>(initialNotice ? "NOT_FOUND" : null);
  const [lastFailedMessage, setLastFailedMessage] = React.useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [streamingMsgId, setStreamingMsgId] = React.useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = React.useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = React.useState(false);
  const composerRef = React.useRef<HTMLTextAreaElement>(null);

  function handleCopy(msgId: string, content: string) {
    void navigator.clipboard?.writeText(content);
    setCopiedMsgId(msgId);
    window.setTimeout(() => {
      setCopiedMsgId((prev) => (prev === msgId ? null : prev));
    }, 1800);
  }

  // Auto-grow composer cleanly (max 148px)
  React.useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [input]);

  const bottomRef = React.useRef<HTMLDivElement>(null);
  const idCounterRef = React.useRef(0);
  const mountedRef = React.useRef(true);
  const activeReqSeqRef = React.useRef(0);
  const openSeqRef = React.useRef(0);
  const abortControllerRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  const hasMountedRef = React.useRef(false);
  const prevMsgCountRef = React.useRef(initialMessages.length);
  React.useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (sending || messages.length > prevMsgCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages, sending]);

  function stopStreaming() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    activeReqSeqRef.current += 1;
    setSending(false);
    setStreamingMsgId(null);
  }

  async function refreshHistory() {
    setHistoryLoading(true);
    setHistoryError(null);
    const res = await getConversationsAction(mode);
    if (!mountedRef.current) return;
    setHistoryLoading(false);
    if (!res.ok || !res.data) {
      setHistoryError(res.error ?? "Could not load saved conversations.");
      return;
    }
    setConversations(res.data);
  }

  async function openConversation(conversationId: string) {
    if (conversationId === activeId && !loadingConversation && messages.length > 0) return;

    // Abort any in-flight generation before switching conversations
    stopStreaming();
    const seq = openSeqRef.current + 1;
    openSeqRef.current = seq;

    setLoadingConversation(true);
    setError(null);
    setErrorCode(null);
    setLastFailedMessage(null);
    setSummary(null);
    setActiveId(conversationId);
    syncConversationUrl(pathname, conversationId);

    const res = await getConversationMessagesAction(conversationId, mode);
    if (!mountedRef.current || openSeqRef.current !== seq) return;
    setLoadingConversation(false);

    if (!res.ok || !res.data) {
      setMessages([]);
      setActiveId(undefined);
      syncConversationUrl(pathname, undefined);
      setError(res.error ?? "Could not open this conversation.");
      setErrorCode(res.errorCode ?? "NOT_FOUND");
      if (res.errorCode === "NOT_FOUND") {
        setConversations((prev) => prev.filter((c) => c.id !== conversationId));
      }
      return;
    }

    setMessages(res.data.messages);
    const convLevel = res.data.conversation.learning_level as LearningLevel;
    if (LEARNING_LEVELS.includes(convLevel)) {
      setLevel(convLevel);
    }
    if (mode === "conversation" && res.data.conversation.scenario) {
      setScenario(res.data.conversation.scenario);
    }
  }

  async function sendText(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || loadingConversation) return;
    const reqSeq = activeReqSeqRef.current + 1;
    activeReqSeqRef.current = reqSeq;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const currentConvId = activeId;
    const fallbackTitle = buildConversationTitle(trimmed, mode, mode === "conversation" ? scenario : null);

    setError(null);
    setErrorCode(null);
    setSending(true);
    setStreamingMsgId(null);
    idCounterRef.current += 1;
    const userMsgId = `tmp-${idCounterRef.current}`;
    idCounterRef.current += 1;
    const aiMsgId = `ai-${idCounterRef.current}`;
    const nowIso = new Date().toISOString();
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed, createdAt: nowIso }
    ]);
    setInput("");

    let aiBubbleAdded = false;
    let accumulated = "";

    const fail = (message: string, code: string, dropEmptyAiBubble: boolean) => {
      if (!mountedRef.current || activeReqSeqRef.current !== reqSeq) return;
      if (dropEmptyAiBubble) {
        setMessages((prev) => prev.filter((m) => m.id !== aiMsgId));
      }
      setSending(false);
      setStreamingMsgId(null);
      setError(message);
      setErrorCode(code);
      setLastFailedMessage(trimmed);
    };

    try {
      const response = await fetch("/api/ai/tutor/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          conversationId: currentConvId,
          message: trimmed,
          learningLevel: level,
          mode,
          scenario: mode === "conversation" ? scenario : undefined
        }),
        signal: controller.signal
      });

      if (!response.ok || !response.body) {
        const json = (await response.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        fail(
          json?.error?.message ?? "Could not start AI Tutor response. Please try again.",
          json?.error?.code ?? (response.status === 401 ? "UNAUTHENTICATED" : "BACKEND_UNAVAILABLE"),
          false
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!mountedRef.current || activeReqSeqRef.current !== reqSeq) return;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          let eventName = "message";
          let dataRaw = "";
          for (const line of frame.split("\n")) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataRaw += line.slice(5).trim();
          }
          if (!dataRaw) continue;
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(dataRaw) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (eventName === "delta" && typeof payload.text === "string") {
            const snapshot = `${accumulated}${payload.text}`;
            accumulated = snapshot;
            if (!aiBubbleAdded) {
              aiBubbleAdded = true;
              setStreamingMsgId(aiMsgId);
              setMessages((prev) => [
                ...prev,
                {
                  id: aiMsgId,
                  role: "assistant",
                  content: snapshot,
                  createdAt: new Date().toISOString(),
                  isNew: false
                }
              ]);
            } else {
              setMessages((prev) =>
                prev.map((m) => (m.id === aiMsgId ? { ...m, content: snapshot } : m))
              );
            }
          } else if (eventName === "error") {
            fail(
              typeof payload.message === "string"
                ? payload.message
                : "AI response interrupted. Please try again.",
              typeof payload.code === "string" ? payload.code : "UNKNOWN_ERROR",
              aiBubbleAdded && !accumulated.trim()
            );
            return;
          } else if (eventName === "done") {
            const savedId =
              typeof payload.conversationId === "string" ? payload.conversationId : currentConvId;
            const savedTitle =
              typeof payload.title === "string" && payload.title.trim()
                ? payload.title
                : fallbackTitle;
            const savedUpdatedAt =
              typeof payload.updatedAt === "string"
                ? payload.updatedAt
                : new Date().toISOString();
            const savedPreview =
              typeof payload.lastMessagePreview === "string"
                ? buildMessagePreview(payload.lastMessagePreview)
                : buildMessagePreview(accumulated);

            if (savedId) {
              setActiveId(savedId);
              syncConversationUrl(pathname, savedId);
              setConversations((prev) => {
                const existing = prev.find((c) => c.id === savedId);
                const updatedItem: ConversationHistoryItem = {
                  id: savedId,
                  title: existing?.title ?? savedTitle,
                  scenario: mode === "conversation" ? existing?.scenario ?? scenario : null,
                  learning_level: level,
                  updated_at: savedUpdatedAt,
                  lastMessagePreview: savedPreview
                };
                return [updatedItem, ...prev.filter((c) => c.id !== savedId)];
              });
            }

            setErrorCode(null);
            setLastFailedMessage(null);
            setSending(false);
            setStreamingMsgId(null);
          }
        }
      }

      if (mountedRef.current && activeReqSeqRef.current === reqSeq) {
        setSending(false);
        setStreamingMsgId(null);
        if (!aiBubbleAdded) {
          fail("The AI stream ended before returning text. Please try again.", "INVALID_OUTPUT", false);
        }
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      fail(
        err instanceof Error ? err.message : "A network error interrupted the AI Tutor.",
        "NETWORK_ERROR",
        aiBubbleAdded && !accumulated.trim()
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }

  function startNew() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    activeReqSeqRef.current += 1;
    openSeqRef.current += 1;
    setActiveId(undefined);
    setMessages([]);
    setSummary(null);
    setError(null);
    setErrorCode(null);
    setLastFailedMessage(null);
    setSending(false);
    setStreamingMsgId(null);
    setLoadingConversation(false);
    syncConversationUrl(pathname, undefined);
  }

  async function onDeleteConfirm() {
    if (!pendingDeleteId) return;
    const id = pendingDeleteId;
    setDeleting(true);
    const res = await deleteConversationAction(id);
    if (!mountedRef.current) return;
    setDeleting(false);
    setPendingDeleteId(null);
    if (!res.ok) {
      setError(res.error ?? "Could not delete conversation.");
      setErrorCode(res.errorCode ?? "DELETE_ERROR");
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      startNew();
    }
    router.refresh();
  }

  async function onSummarize() {
    if (!activeId) return;
    setSummarizing(true);
    setError(null);
    const res = await summarizeConversationAction(activeId);
    if (!mountedRef.current) return;
    setSummarizing(false);
    if (!res.ok) {
      setError(res.error ?? "Could not generate feedback.");
      setErrorCode(res.errorCode ?? "UNKNOWN_ERROR");
    } else {
      setSummary(res.data as ConversationSummary);
    }
  }

  const historyPanel = (
    <div className="flex h-full flex-col">
      <Button
        onClick={() => {
          startNew();
          setMobileHistoryOpen(false);
        }}
        className="w-full"
        size="sm"
      >
        <MessageSquarePlus className="h-4 w-4" /> New {mode === "conversation" ? "Practice" : "Chat"}
      </Button>

      <div className="mt-4 space-y-1.5">
        <Label htmlFor="ai-level">Learning Level</Label>
        <Select id="ai-level" value={level} onChange={(e) => setLevel(e.target.value as LearningLevel)}>
          {LEARNING_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </Select>
      </div>

      {mode === "conversation" ? (
        <div className="mt-3 space-y-1.5">
          <Label htmlFor="ai-scenario">Scenario</Label>
          <Select
            id="ai-scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            disabled={Boolean(activeId)}
          >
            {CONVERSATION_SCENARIOS.map((sc) => (
              <option key={sc} value={sc}>
                {sc}
              </option>
            ))}
          </Select>
        </div>
      ) : null}

      <div className="mb-2 mt-5 flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Saved History
        </p>
        <button
          type="button"
          onClick={() => void refreshHistory()}
          disabled={historyLoading}
          aria-label="Refresh saved history"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3 w-3", historyLoading && "animate-spin")} />
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
        {historyLoading ? (
          <div className="space-y-2" aria-label="Loading saved conversations">
            {[0, 1, 2].map((i) => (
              <div key={i} className="animate-pulse rounded-xl border bg-surface/50 p-2.5">
                <div className="h-3.5 w-3/4 rounded bg-muted" />
                <div className="mt-2 h-2.5 w-full rounded bg-muted/80" />
                <div className="mt-1.5 h-2 w-1/3 rounded bg-muted/70" />
              </div>
            ))}
          </div>
        ) : historyError ? (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-xs">
            <AlertCircle className="mx-auto mb-1.5 h-4 w-4 text-red-600 dark:text-red-300" />
            <p className="font-medium text-red-800 dark:text-red-200">{historyError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 h-7 text-xs"
              onClick={() => void refreshHistory()}
            >
              Retry
            </Button>
          </div>
        ) : conversations.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-surface/40 px-3 py-6 text-center">
            <MessageSquare className="mx-auto mb-2 h-5 w-5 text-muted-foreground/70" />
            <p className="text-xs font-medium text-foreground/85">
              Your conversations will appear here.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Ask a question to start saving history.
            </p>
          </div>
        ) : (
          conversations.map((c) => {
            const isActive = activeId === c.id;
            return (
              <div
                key={c.id}
                className={cn(
                  "group relative flex items-start gap-2 rounded-xl px-2.5 py-2 transition-colors",
                  isActive ? "text-foreground" : "hover:bg-surface/70"
                )}
              >
                {isActive ? (
                  <motion.span
                    layoutId={`chat-history-pill-${mode}`}
                    transition={SUBTLE_SPRING}
                    className="absolute inset-0 rounded-xl border border-primary/20 bg-secondary"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    void openConversation(c.id);
                    setMobileHistoryOpen(false);
                  }}
                  className="relative z-10 min-w-0 flex-1 text-left"
                  aria-current={isActive ? "true" : undefined}
                >
                  <p className="truncate text-xs font-semibold leading-snug text-foreground">
                    {c.title}
                  </p>
                  {c.lastMessagePreview ? (
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {c.lastMessagePreview}
                    </p>
                  ) : (
                    <p className="mt-0.5 text-[11px] italic text-muted-foreground/80">
                      No messages yet
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="h-2.5 w-2.5" />
                    {formatHistoryTimestamp(c.updated_at)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(c.id)}
                  aria-label={`Delete conversation ${c.title}`}
                  className="relative z-10 mt-0.5 rounded-md p-1 text-muted-foreground/75 transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
      {/* Desktop Saved History Sidebar */}
      <Card className="hidden max-h-[700px] flex-col p-4 lg:flex">{historyPanel}</Card>

      {/* Mobile Saved History Slide-Over Drawer */}
      <AnimatePresence>
        {mobileHistoryOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileHistoryOpen(false);
            }}
            className="fixed inset-0 z-50 flex bg-black/45 backdrop-blur-[2px] lg:hidden"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Saved conversation history"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: CALM_EASE }}
              className="flex h-full w-[86vw] max-w-[320px] flex-col border-r bg-card p-4 shadow-2xl"
            >
              <div className="mb-3 flex items-center justify-between border-b pb-2.5">
                <span className="font-display text-xl text-foreground">History</span>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  aria-label="Close history drawer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{historyPanel}</div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Chat Pane */}
      <Card className="flex h-[calc(100svh-210px)] min-h-[540px] max-h-[720px] flex-col overflow-hidden shadow-[var(--shadow-elevated)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface/40 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-input bg-card px-2.5 text-xs font-medium text-foreground hover:bg-muted lg:hidden"
              aria-label="Open saved history"
            >
              <History className="h-3.5 w-3.5 text-primary" />
              <span>History</span>
            </button>
            <Sparkles className="hidden h-4 w-4 text-primary sm:inline" />
            <span className="text-sm font-semibold tracking-[-0.01em]">
              {mode === "conversation" ? `Scenario: ${scenario}` : "WordWise AI Tutor"}
            </span>
            <Badge variant="primary" className="hidden sm:inline-flex">
              {level}
            </Badge>
          </div>
          {mode === "conversation" && messages.length >= 2 && activeId ? (
            <Button variant="outline" size="sm" onClick={onSummarize} disabled={summarizing}>
              {summarizing ? "Summarizing..." : "Get Session Feedback"}
            </Button>
          ) : null}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loadingConversation ? (
            <div className="space-y-4 py-4" aria-label="Loading conversation messages">
              <div className="ml-auto h-12 w-2/3 animate-pulse rounded-2xl bg-primary/15" />
              <div className="h-24 w-4/5 animate-pulse rounded-2xl border bg-muted/50" />
              <div className="ml-auto h-10 w-1/2 animate-pulse rounded-2xl bg-primary/15" />
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-4 py-8 text-center">
              <p className="text-sm font-semibold">
                {mode === "conversation"
                  ? `Start practicing "${scenario}" — say hello in English!`
                  : "Ask me anything about English vocabulary, grammar, or writing."}
              </p>
              {mode === "tutor" ? (
                <div className="mx-auto grid max-w-xl gap-2 sm:grid-cols-2">
                  {TUTOR_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void sendText(s)}
                      className="rounded-xl border bg-muted/40 p-3 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {!loadingConversation &&
            messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: CALM_EASE }}
                className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "rounded-2xl px-4 py-3 text-sm leading-relaxed",
                    m.role === "user"
                      ? "max-w-[82%] whitespace-pre-wrap bg-foreground text-background shadow-[var(--shadow-card)]"
                      : "w-full max-w-[94%] border bg-surface/65 text-foreground sm:max-w-[86%]"
                  )}
                >
                  {m.role === "assistant" ? (
                    <>
                      <AiResponse content={m.content} animate={Boolean(m.isNew)} />
                      {streamingMsgId === m.id ? (
                        <span
                          aria-label="Generating"
                          className="ml-1 inline-block h-2 w-2 animate-pulse rounded-full bg-primary align-middle"
                        />
                      ) : null}
                    </>
                  ) : (
                    <p>{m.content}</p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-3 border-t border-current/10 pt-1.5 text-[10px] opacity-65">
                    <span>
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                    {m.role === "assistant" ? (
                      <button
                        type="button"
                        onClick={() => handleCopy(m.id, m.content)}
                        aria-label="Copy response"
                        className="inline-flex items-center gap-1 font-medium transition-opacity hover:opacity-100"
                      >
                        {copiedMsgId === m.id ? (
                          <>
                            <Check className="h-3 w-3 text-success" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>
              </motion.div>
            ))}

          {sending && !streamingMsgId ? (
            <div className="max-w-[86%]">
              <AiThinkingIndicator />
            </div>
          ) : null}

          {summarizing ? (
            <div className="max-w-[86%]">
              <AiThinkingIndicator compact />
            </div>
          ) : null}

          {summary ? (
            <Card className="border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <p className="font-bold text-emerald-900 dark:text-emerald-200">Session Feedback Summary</p>
              <p className="mt-1">{summary.overallSummary}</p>
              {summary.naturalExpressions.length > 0 ? (
                <p className="mt-2">
                  <strong>Natural expressions:</strong> {summary.naturalExpressions.join(" · ")}
                </p>
              ) : null}
            </Card>
          ) : null}

          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
              <span>{error}</span>
              {lastFailedMessage && !NON_RETRYABLE_CODES.has(errorCode ?? "") ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={sending}
                  onClick={() => {
                    const msg = lastFailedMessage;
                    setLastFailedMessage(null);
                    setErrorCode(null);
                    void sendText(msg);
                  }}
                >
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendText(input);
          }}
          className="border-t bg-surface/35 p-3 sm:p-4"
        >
          <div className="flex items-end gap-2 rounded-2xl border border-input bg-card p-2 shadow-[var(--shadow-card)] transition-all focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
            <textarea
              ref={composerRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === "conversation"
                  ? "Reply in English…"
                  : "Ask about a word, grammar rule, or sentence…"
              }
              className="max-h-[148px] min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendText(input);
                }
              }}
            />
            <AnimatePresence mode="wait" initial={false}>
              {sending ? (
                <motion.div
                  key="stop"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 w-9 rounded-xl p-0"
                    onClick={stopStreaming}
                    aria-label="Stop generating"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </Button>
                </motion.div>
              ) : (
                <motion.div
                  key="send"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <Button
                    type="submit"
                    size="sm"
                    className="h-9 w-9 rounded-xl p-0"
                    disabled={!input.trim() || loadingConversation}
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <p className="mt-1.5 px-1 text-[10px] text-muted-foreground">
            Enter to send · Shift+Enter for new line
          </p>
        </form>
      </Card>

      <ConfirmDialog
        open={pendingDeleteId !== null}
        title="Delete conversation?"
        description="Delete this conversation permanently? All messages in it will be removed."
        confirmLabel="Delete"
        destructive
        busy={deleting}
        onConfirm={() => void onDeleteConfirm()}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}

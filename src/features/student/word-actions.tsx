"use client";

import * as React from "react";
import { Bookmark, Check, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toggleBookmarkAction, toggleLearnedAction } from "@/app/actions/student";

export function LearnToggleButton({
  wordId,
  initialLearned,
  compact = false
}: {
  wordId: string;
  initialLearned: boolean;
  compact?: boolean;
}) {
  const [learned, setLearned] = React.useState(initialLearned);
  const [pending, setPending] = React.useState(false);

  async function onToggle() {
    setPending(true);
    const prev = learned;
    setLearned(!prev);
    const res = await toggleLearnedAction(wordId);
    if (!res.ok) setLearned(prev);
    else if (res.data) setLearned(res.data.isLearned);
    setPending(false);
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={learned}
      aria-label={learned ? "Mark word as unlearned" : "Mark word as learned"}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        compact ? "h-8 w-8" : "h-9 px-3",
        learned
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "border-input bg-card text-foreground hover:bg-muted"
      )}
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : learned ? (
        <CheckCircle2 className="h-3.5 w-3.5" />
      ) : (
        <Check className="h-3.5 w-3.5" />
      )}
      {compact ? null : <span>{learned ? "Learned" : "Mark Learned"}</span>}
    </button>
  );
}

export function BookmarkToggleButton({
  wordId,
  initialBookmarked,
  compact = false
}: {
  wordId: string;
  initialBookmarked: boolean;
  compact?: boolean;
}) {
  const [bookmarked, setBookmarked] = React.useState(initialBookmarked);
  const [pending, setPending] = React.useState(false);

  async function onToggle() {
    setPending(true);
    const prev = bookmarked;
    setBookmarked(!prev);
    const res = await toggleBookmarkAction(wordId);
    if (!res.ok) setBookmarked(prev);
    else if (res.data) setBookmarked(res.data.isBookmarked);
    setPending(false);
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending}
      aria-pressed={bookmarked}
      aria-label={bookmarked ? "Remove bookmark" : "Bookmark word"}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        compact ? "h-8 w-8" : "h-9 px-3",
        bookmarked
          ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
          : "border-input bg-card text-foreground hover:bg-muted"
      )}
    >
      {pending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Bookmark className={cn("h-3.5 w-3.5", bookmarked && "fill-current")} />
      )}
      {compact ? null : <span>{bookmarked ? "Bookmarked" : "Bookmark"}</span>}
    </button>
  );
}

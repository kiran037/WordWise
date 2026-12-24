"use client";

import * as React from "react";
import { Database, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { importLegacyDataAction } from "@/app/actions/student";

interface LegacySnapshot {
  learnedLegacyIds: number[];
  bookmarkedLegacyIds: number[];
  quizHistory: Array<{
    date: string;
    score: number;
    total: number;
    difficulty: "Easy" | "Medium" | "Hard" | "Mixed";
  }>;
  theme?: "light" | "dark";
}

function readLegacySnapshot(): LegacySnapshot | null {
  try {
    const learnedRaw = localStorage.getItem("wordwise_learned_words");
    const bmRaw = localStorage.getItem("wordwise_bookmarked_words");
    const quizRaw = localStorage.getItem("wordwise_quiz_history");
    const themeRaw = localStorage.getItem("wordwise_theme");

    const learnedLegacyIds: number[] = learnedRaw ? JSON.parse(learnedRaw) : [];
    const bookmarkedLegacyIds: number[] = bmRaw ? JSON.parse(bmRaw) : [];
    const quizHistoryRaw: unknown[] = quizRaw ? JSON.parse(quizRaw) : [];
    const quizHistory = Array.isArray(quizHistoryRaw)
      ? quizHistoryRaw
          .filter(
            (q): q is { date: string; score: number; total: number; difficulty?: string } =>
              Boolean(q) &&
              typeof q === "object" &&
              typeof (q as { date?: unknown }).date === "string" &&
              typeof (q as { score?: unknown }).score === "number" &&
              typeof (q as { total?: unknown }).total === "number"
          )
          .map((q) => {
            const difficulty: "Easy" | "Medium" | "Hard" | "Mixed" =
              q.difficulty === "Easy" || q.difficulty === "Medium" || q.difficulty === "Hard"
                ? q.difficulty
                : "Mixed";
            return {
              date: q.date,
              score: q.score,
              total: q.total,
              difficulty
            };
          })
      : [];

    const hasData =
      (Array.isArray(learnedLegacyIds) && learnedLegacyIds.length > 0) ||
      (Array.isArray(bookmarkedLegacyIds) && bookmarkedLegacyIds.length > 0) ||
      quizHistory.length > 0;

    if (!hasData) return null;
    return {
      learnedLegacyIds: Array.isArray(learnedLegacyIds) ? learnedLegacyIds : [],
      bookmarkedLegacyIds: Array.isArray(bookmarkedLegacyIds) ? bookmarkedLegacyIds : [],
      quizHistory,
      theme: themeRaw === "dark" || themeRaw === "light" ? themeRaw : undefined
    };
  } catch {
    return null;
  }
}

function subscribeClient(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

export function LegacyMigrationCard() {
  const isClient = React.useSyncExternalStore(
    subscribeClient,
    () => true,
    () => false
  );
  const snapshot = React.useMemo(() => (isClient ? readLegacySnapshot() : null), [isClient]);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function onImport() {
    if (!snapshot) return;
    setLoading(true);
    setError(null);
    setStatus(null);
    const res = await importLegacyDataAction(snapshot);
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Migration failed.");
      return;
    }
    setStatus(res.message ?? "Legacy progress imported safely. Local data was preserved.");
  }

  if (!snapshot) {
    return (
      <div className="rounded-xl border border-dashed bg-muted/40 p-4 text-xs text-muted-foreground">
        No legacy WordWise v1 Local Storage records detected on this browser.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-indigo-200 bg-secondary/70 p-4 dark:border-indigo-500/30">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold">Legacy Local Storage Data Detected</h4>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Found <strong>{snapshot.learnedLegacyIds.length}</strong> learned words,{" "}
              <strong>{snapshot.bookmarkedLegacyIds.length}</strong> bookmarks, and{" "}
              <strong>{snapshot.quizHistory.length}</strong> quiz records. Import them safely to
              your account—local data is never deleted automatically and duplicates are skipped.
            </p>
            {status ? <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">{status}</p> : null}
            {error ? <p className="mt-2 text-xs font-semibold text-destructive">{error}</p> : null}
          </div>
        </div>
        <Button size="sm" onClick={onImport} disabled={loading}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Import to My Account
        </Button>
      </div>
    </div>
  );
}

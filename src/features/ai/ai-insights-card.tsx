"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { AiThinkingIndicator } from "@/components/shared/ai-response";
import { CALM_EASE } from "@/components/shared/motion";
import { generateLearningInsightsAction } from "@/app/actions/ai";

interface Insights {
  summary: string;
  strengths: string[];
  areasToImprove: string[];
  suggestedNextSteps: string[];
  recommendedWords: Array<{ word: string; reason: string }>;
  recommendedRevision: string[];
}

export function AiInsightsCard({ initial }: { initial: Insights | null }) {
  const [insights, setInsights] = React.useState<Insights | null>(initial);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onGenerate() {
    setLoading(true);
    setError(null);
    const res = await generateLearningInsightsAction();
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Insights unavailable.");
    else setInsights(res.data as Insights);
  }

  return (
    <Card className="bg-surface/70 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.015em]">
            <Sparkles className="h-4 w-4 text-primary" /> Learning Insights
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Personalized study tips based on your recent words and quizzes.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/ai" className="text-xs font-semibold text-primary hover:underline">
            AI Studio →
          </Link>
          <Button size="sm" variant="outline" onClick={onGenerate} disabled={loading}>
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? "Analyzing..." : insights ? "Refresh" : "Analyze Progress"}
          </Button>
        </div>
      </div>

      {loading ? <AiThinkingIndicator compact className="mt-4" /> : null}

      {error ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={onGenerate} disabled={loading}>
            Retry
          </Button>
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {insights && !loading ? (
          <motion.div
            key="insights-ready"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: CALM_EASE }}
            className="mt-4 grid gap-4 text-xs md:grid-cols-3"
          >
          <div className="rounded-xl border bg-card p-3.5 md:col-span-3">
            <p className="font-medium leading-relaxed">{insights.summary}</p>
          </div>
          <div className="rounded-xl border bg-card p-3.5">
            <Badge variant="success" className="mb-2">Strengths</Badge>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {insights.strengths.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-3.5">
            <Badge variant="warning" className="mb-2">Focus Areas</Badge>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {insights.areasToImprove.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div className="rounded-xl border bg-card p-3.5">
            <Badge variant="primary" className="mb-2">Next Steps</Badge>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              {insights.suggestedNextSteps.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Card>
  );
}

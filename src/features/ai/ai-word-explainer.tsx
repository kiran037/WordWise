"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Input, Label, Select } from "@/components/ui/primitives";
import { AiThinkingIndicator } from "@/components/shared/ai-response";
import { CALM_EASE } from "@/components/shared/motion";
import { checkWordSentenceAction, explainWordWithAiAction } from "@/app/actions/ai";

interface WordExplanation {
  word: string;
  simpleMeaning: string;
  detailedExplanation: string;
  easyDefinition: string;
  partOfSpeech: string;
  pronunciationGuidance: string;
  exampleSentences: string[];
  synonyms: string[];
  antonyms: string[];
  commonMistakes: string[];
  realWorldUsage: string;
  memoryTrick: string;
  similarWordsComparison: Array<{ word: string; difference: string }>;
}

interface SentenceCheck {
  isCorrect: boolean;
  verdict: string;
  explanation: string;
  betterSentence: string;
  alternatives: string[];
}

export function AiWordExplainer({ wordId, word }: { wordId: string; word: string }) {
  const [level, setLevel] = React.useState<"simple" | "normal" | "advanced">("normal");
  const [loading, setLoading] = React.useState(false);
  const [data, setData] = React.useState<WordExplanation | null>(null);
  const [cached, setCached] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [sentence, setSentence] = React.useState("");
  const [checking, setChecking] = React.useState(false);
  const [checkResult, setCheckResult] = React.useState<SentenceCheck | null>(null);

  async function onExplain() {
    setLoading(true);
    setError(null);
    const res = await explainWordWithAiAction({ wordId, word, level });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "AI explanation unavailable.");
      return;
    }
    setData(res.data.explanation as WordExplanation);
    setCached(res.data.cached);
  }

  async function onCheckSentence(e: React.FormEvent) {
    e.preventDefault();
    if (!sentence.trim()) return;
    setChecking(true);
    setError(null);
    const res = await checkWordSentenceAction({ word, sentence });
    setChecking(false);
    if (!res.ok) setError(res.error ?? "Could not check sentence.");
    else setCheckResult(res.data as SentenceCheck);
  }

  return (
    <Card className="bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Sparkles className="h-4 w-4 text-primary" /> Explain with Gemini AI
          </h2>
          <p className="text-xs text-muted-foreground">
            Generates deeper examples, memory tricks, common mistakes, and checks your own sentence.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            aria-label="Explanation complexity"
            value={level}
            onChange={(e) => setLevel(e.target.value as "simple" | "normal" | "advanced")}
            className="w-36"
          >
            <option value="simple">Very Simple</option>
            <option value="normal">Normal</option>
            <option value="advanced">Advanced</option>
          </Select>
          <Button size="sm" onClick={onExplain} disabled={loading}>
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? "Preparing..." : "Explain"}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {loading ? (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="mt-4"
          >
            <AiThinkingIndicator />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {error ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={onExplain} disabled={loading}>
            Retry
          </Button>
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {data && !loading ? (
          <motion.div
            key={`${data.word}-${level}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: CALM_EASE }}
            className="mt-5 space-y-4 rounded-2xl border bg-card p-5 text-sm"
          >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-primary">{data.simpleMeaning}</p>
            {cached ? <Badge>Cached</Badge> : <Badge variant="primary">Fresh Gemini Result</Badge>}
          </div>
          <p className="text-muted-foreground">{data.detailedExplanation}</p>
          <p className="text-xs">
            <strong>Pronunciation guide:</strong> {data.pronunciationGuidance}
          </p>
          <div>
            <p className="text-xs font-bold uppercase text-muted-foreground">Example Sentences</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
              {data.exampleSentences.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <strong>Real-world usage:</strong> {data.realWorldUsage}
            </div>
            <div>
              <strong>Memory trick:</strong> {data.memoryTrick}
            </div>
          </div>
          {data.commonMistakes.length > 0 ? (
            <div className="text-xs">
              <strong>Common mistakes:</strong> {data.commonMistakes.join(" · ")}
            </div>
          ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <form onSubmit={onCheckSentence} className="mt-5 space-y-2 border-t pt-4">
        <Label htmlFor="check-own-sentence">Try your own sentence with &ldquo;{word}&rdquo;</Label>
        <div className="flex gap-2">
          <Input
            id="check-own-sentence"
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder={`Write a sentence using "${word}"...`}
          />
          <Button type="submit" variant="outline" disabled={checking || !sentence.trim()}>
            {checking ? "Checking..." : "Check"}
          </Button>
        </div>
        {checking ? <AiThinkingIndicator compact className="mt-2" /> : null}
        {checkResult ? (
          <div
            className={`mt-2 rounded-lg border p-3 text-xs ${
              checkResult.isCorrect
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "border-amber-200 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
            }`}
          >
            <p className="font-bold">{checkResult.verdict}</p>
            <p className="mt-1">{checkResult.explanation}</p>
            <p className="mt-1">
              <strong>Better sentence:</strong> {checkResult.betterSentence}
            </p>
          </div>
        ) : null}
      </form>
    </Card>
  );
}

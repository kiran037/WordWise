"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Loader2, Play, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, Label, ProgressBar, Select } from "@/components/ui/primitives";
import { CALM_EASE } from "@/components/shared/motion";
import { createQuizAction, submitQuizAnswerAction } from "@/app/actions/student";
import { cn } from "@/lib/utils";
import type { PublicQuizQuestion, QuestionType, QuizDifficulty, VocabularyCategoryRow } from "@/types/database";

const ALL_TYPES: Array<{ key: QuestionType; label: string }> = [
  { key: "meaning", label: "Definition MCQ" },
  { key: "word", label: "Definition → Word" },
  { key: "sentence", label: "Fill in the Blank" },
  { key: "synonym", label: "Synonym" },
  { key: "antonym", label: "Antonym" },
  { key: "identification", label: "Clue Identification" }
];

export function QuizSetupForm({
  categories,
  defaultSource = "all"
}: {
  categories: Pick<VocabularyCategoryRow, "id" | "name">[];
  defaultSource?: "all" | "bookmarks";
}) {
  const router = useRouter();
  const [categoryId, setCategoryId] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<QuizDifficulty>("Mixed");
  const [questionCount, setQuestionCount] = React.useState(10);
  const [source, setSource] = React.useState<"all" | "bookmarks">(defaultSource);
  const [types, setTypes] = React.useState<QuestionType[]>(["meaning", "word", "sentence"]);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  function toggleType(t: QuestionType) {
    setTypes((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  }

  async function onStart() {
    setError(null);
    setLoading(true);
    const res = await createQuizAction({
      categoryId: source === "all" && categoryId ? categoryId : null,
      difficulty,
      questionCount,
      questionTypes: types,
      source
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Unable to start quiz.");
      return;
    }
    router.push(`/quiz/${res.data.attemptId}`);
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="space-y-6">
        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="q-source">Source</Label>
            <Select
              id="q-source"
              value={source}
              onChange={(e) => setSource(e.target.value as "all" | "bookmarks")}
            >
              <option value="all">All Published Words</option>
              <option value="bookmarks">My Bookmarked Words</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-category">Category</Label>
            <Select
              id="q-category"
              value={categoryId}
              disabled={source === "bookmarks"}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="q-diff">Difficulty</Label>
            <Select
              id="q-diff"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
            >
              <option value="Mixed">Mixed</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Number of Questions</Label>
          <div className="grid grid-cols-4 gap-2.5">
            {[5, 10, 15, 20].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setQuestionCount(c)}
                aria-pressed={questionCount === c}
                className={cn(
                  "rounded-xl border px-3 py-3 text-sm font-semibold tabular-nums transition-all active:scale-[0.98]",
                  questionCount === c
                    ? "border-primary bg-secondary text-secondary-foreground shadow-[var(--shadow-card)]"
                    : "border-input bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground"
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>Question Formats</Label>
          <div className="flex flex-wrap gap-2">
            {ALL_TYPES.map((t) => {
              const active = types.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => toggleType(t.key)}
                  aria-pressed={active}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    active
                      ? "border-primary bg-secondary text-secondary-foreground"
                      : "border-input bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <p className="text-xs text-muted-foreground">
            Answers are graded securely on the server—correct choices are never sent early.
          </p>
          <Button size="lg" onClick={onStart} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Start Quiz
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function QuizRunner({
  attemptId,
  initialQuestions
}: {
  attemptId: string;
  initialQuestions: PublicQuizQuestion[];
}) {
  const router = useRouter();
  const [questions, setQuestions] = React.useState<PublicQuizQuestion[]>(initialQuestions);
  const firstUnanswered = initialQuestions.findIndex((q) => !q.answered);
  const [index, setIndex] = React.useState(firstUnanswered >= 0 ? firstUnanswered : 0);
  const [selected, setSelected] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const q = questions[index];
  if (!q) return null;

  const answeredCount = questions.filter((item) => item.answered).length;
  const pct = Math.round((answeredCount / questions.length) * 100);
  const letters = ["A", "B", "C", "D"];

  async function onSubmit() {
    if (!q || q.answered) return;
    if (!selected) {
      setError("Please select an answer before submitting.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const res = await submitQuizAnswerAction({
      attemptId,
      questionId: q.id,
      selectedAnswer: selected
    });
    setSubmitting(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to submit answer.");
      return;
    }
    const graded = res.data;
    setQuestions((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              answered: true,
              selectedAnswer: selected,
              isCorrect: graded.isCorrect,
              correctAnswer: graded.correctAnswer,
              explanation: graded.explanation
            }
          : item
      )
    );
  }

  function onNext() {
    if (index < questions.length - 1) {
      setIndex((i) => i + 1);
      setSelected("");
      setError(null);
    } else {
      router.push(`/quiz/results/${attemptId}`);
      router.refresh();
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="tabular-nums">
          Question {index + 1} of {questions.length}
        </span>
        <Badge variant="primary">
          {answeredCount}/{questions.length} answered
        </Badge>
      </div>
      <ProgressBar value={pct} label="Quiz progress" />

      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.24, ease: CALM_EASE }}
        >
          <Card className="p-6 shadow-[var(--shadow-elevated)] sm:p-9">
            <Badge variant="ember" className="mb-4 uppercase">
              {q.questionType}
            </Badge>
            <h2 className="font-display text-3xl leading-snug text-foreground sm:text-4xl">
              {q.promptText}
            </h2>

            <div className="mt-7 space-y-2.5" role="group" aria-label="Answer choices">
              {q.options.map((opt, oi) => {
                const isChosen = (q.answered ? q.selectedAnswer : selected) === opt;
                const isRight = q.answered && q.correctAnswer === opt;
                const isWrong = q.answered && isChosen && !isRight;
                return (
                  <button
                    key={`${q.id}-${oi}`}
                    type="button"
                    disabled={q.answered || submitting}
                    onClick={() => {
                      setSelected(opt);
                      setError(null);
                    }}
                    aria-pressed={isChosen}
                    className={cn(
                      "flex w-full items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left text-sm transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isRight
                        ? "border-emerald-500 bg-emerald-500/12 font-semibold text-emerald-900 dark:text-emerald-200"
                        : isWrong
                          ? "border-red-500 bg-red-500/12 text-red-900 dark:text-red-200"
                          : isChosen
                            ? "border-primary bg-secondary font-semibold text-secondary-foreground"
                            : "border-input bg-card hover:border-foreground/25 hover:bg-surface/70"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                        isChosen && !q.answered
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-foreground"
                      )}
                    >
                      {letters[oi] ?? oi + 1}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {isRight ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : null}
                    {isWrong ? <XCircle className="h-4 w-4 shrink-0 text-red-600" /> : null}
                  </button>
                );
              })}
            </div>

            {q.answered ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: CALM_EASE }}
                role="status"
                className={cn(
                  "mt-5 rounded-2xl border p-4 text-xs leading-relaxed",
                  q.isCorrect
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                    : "border-red-500/30 bg-red-500/10 text-red-900 dark:text-red-200"
                )}
              >
                <p className="font-bold">{q.isCorrect ? "Correct answer!" : "Incorrect"}</p>
                <p className="mt-1">
                  {!q.isCorrect ? (
                    <>
                      Correct answer: <strong>{q.correctAnswer}</strong>.{" "}
                    </>
                  ) : null}
                  {q.explanation}
                </p>
              </motion.div>
            ) : null}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
              <span className="text-xs font-semibold text-destructive">{error ?? ""}</span>
              {q.answered ? (
                <Button onClick={onNext}>
                  {index === questions.length - 1 ? "View Results" : "Next Question"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button onClick={onSubmit} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Submit Answer
                </Button>
              )}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

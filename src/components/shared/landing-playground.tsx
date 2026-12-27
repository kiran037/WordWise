"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  RotateCw,
  Sparkles,
  Volume2,
  XCircle
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { CALM_EASE, FLIP_SPRING, SUBTLE_SPRING } from "@/components/shared/motion";
import { cn } from "@/lib/utils";

type TabId = "tutor" | "quiz" | "flashcard";

const TABS: Array<{ id: TabId; label: string; icon: typeof Sparkles }> = [
  { id: "tutor", label: "AI Tutor", icon: Sparkles },
  { id: "quiz", label: "Quick Quiz", icon: Brain },
  { id: "flashcard", label: "3D Flashcard", icon: RotateCw }
];

const TUTOR_DEMOS = [
  {
    q: "Affect vs. effect?",
    prompt: "How do I remember the difference between affect and effect?",
    title: "Think R·A·V·E·N",
    body: [
      { label: "Affect → Verb (action)", ex: "Heavy rain affected our travel plans." },
      { label: "Effect → Noun (result)", ex: "The effect of daily practice was immediate." }
    ]
  },
  {
    q: "Remember resilient?",
    prompt: "Give me a quick trick to remember the word resilient.",
    title: "Picture a spring rebounding",
    body: [
      { label: "Core meaning", ex: "Recovering quickly from setbacks or adapting under pressure." },
      { label: "Natural use", ex: "Resilient learners treat mistakes as feedback, not failure." }
    ]
  },
  {
    q: "Polite disagree?",
    prompt: "How can I disagree politely during a college presentation?",
    title: "3 natural academic phrases",
    body: [
      { label: "Acknowledge + pivot", ex: "“I see your point; however, the data suggests another angle.”" },
      { label: "Gentle contrast", ex: "“That’s a strong observation—could we also consider the trade-offs?”" }
    ]
  }
];

const QUIZ_OPTIONS = [
  { id: "a", text: "Extremely loud and disruptive", correct: false },
  { id: "b", text: "Lasting for a very short time", correct: true },
  { id: "c", text: "Written with formal precision", correct: false },
  { id: "d", text: "Deeply rooted in tradition", correct: false }
];

/**
 * Interactive product playground right on the Landing page.
 * Lets visitors genuinely experience AI Tutor previews, answer a quiz item,
 * and flip a 3D flashcard before creating an account.
 */
export function LandingPlayground() {
  const [tab, setTab] = React.useState<TabId>("tutor");
  const [demoIdx, setDemoIdx] = React.useState(0);
  const [choice, setChoice] = React.useState<string | null>(null);
  const [flipped, setFlipped] = React.useState(false);

  const demo = TUTOR_DEMOS[demoIdx] ?? TUTOR_DEMOS[0]!;
  const chosenOption = QUIZ_OPTIONS.find((o) => o.id === choice);

  return (
    <div className="overflow-hidden rounded-[30px] border border-border bg-card shadow-[var(--shadow-elevated)]">
      {/* Segmented sliding tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-surface/60 px-5 py-3.5 sm:px-7">
        <div
          role="tablist"
          aria-label="Interactive product preview"
          className="inline-flex rounded-full border border-border bg-background/80 p-1"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="landing-playground-pill"
                    transition={SUBTLE_SPRING}
                    className="absolute inset-0 rounded-full bg-foreground"
                  />
                ) : null}
                <Icon className={cn("relative z-10 h-3.5 w-3.5", active && "text-ember")} />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-medium text-muted-foreground">
          Interactive preview · Try clicking
        </span>
      </div>

      {/* Stage */}
      <div className="min-h-[330px] p-6 sm:p-9">
        <AnimatePresence mode="wait">
          {tab === "tutor" ? (
            <motion.div
              key="tab-tutor"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: CALM_EASE }}
              className="space-y-5"
            >
              <div className="flex flex-wrap gap-2">
                {TUTOR_DEMOS.map((d, i) => (
                  <button
                    key={d.q}
                    type="button"
                    onClick={() => setDemoIdx(i)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-all",
                      i === demoIdx
                        ? "border-primary bg-secondary text-secondary-foreground"
                        : "border-input bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {d.q}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={demoIdx}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: CALM_EASE }}
                  className="space-y-3.5"
                >
                  <div className="ml-auto max-w-[85%] rounded-2xl bg-foreground px-4 py-3 text-sm text-background">
                    {demo.prompt}
                  </div>
                  <div className="max-w-[92%] rounded-2xl border bg-surface/65 p-5 text-sm">
                    <p className="font-semibold text-primary">{demo.title}</p>
                    <div className="mt-3 space-y-2.5">
                      {demo.body.map((b) => (
                        <div key={b.label} className="rounded-xl bg-card px-3.5 py-2.5 text-xs">
                          <span className="font-semibold text-foreground">{b.label}</span>
                          <p className="mt-0.5 italic text-muted-foreground">{b.ex}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          ) : tab === "quiz" ? (
            <motion.div
              key="tab-quiz"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: CALM_EASE }}
              className="mx-auto max-w-xl space-y-5"
            >
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ember">
                  Sample Question · Definition MCQ
                </span>
                <h3 className="font-display mt-1.5 text-3xl text-foreground sm:text-4xl">
                  What does <em className="text-primary">ephemeral</em> mean?
                </h3>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {QUIZ_OPTIONS.map((o) => {
                  const selected = choice === o.id;
                  const showRight = choice !== null && o.correct;
                  const showWrong = selected && !o.correct;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setChoice(o.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-xs font-medium transition-all active:scale-[0.98]",
                        showRight
                          ? "border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200"
                          : showWrong
                            ? "border-red-500 bg-red-500/12 text-red-900 dark:text-red-200"
                            : "border-input bg-card hover:border-primary/40"
                      )}
                    >
                      <span>{o.text}</span>
                      {showRight ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : null}
                      {showWrong ? <XCircle className="h-4 w-4 shrink-0 text-red-600" /> : null}
                    </button>
                  );
                })}
              </div>

              {chosenOption ? (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "rounded-xl border px-4 py-2.5 text-xs font-medium",
                    chosenOption.correct
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                  )}
                >
                  {chosenOption.correct
                    ? "Exact match! Real quizzes grade securely on the server and save explanations to your progress history."
                    : "Not quite—ephemeral describes something fleeting, like morning mist. Try the green choice above!"}
                </motion.p>
              ) : null}
            </motion.div>
          ) : (
            <motion.div
              key="tab-flashcard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: CALM_EASE }}
              className="mx-auto flex max-w-md flex-col items-center gap-4"
            >
              <div className="perspective-1200 w-full">
                <motion.div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={FLIP_SPRING}
                  style={{ transformStyle: "preserve-3d" }}
                  className="relative h-[220px] w-full cursor-pointer rounded-3xl"
                >
                  <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl border bg-surface/60 p-6 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                      Adjective · Click to flip
                    </span>
                    <p className="font-display mt-2 text-5xl text-foreground">Serendipity</p>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Volume2 className="h-3.5 w-3.5 text-primary" /> /ˌser.ənˈdɪp.ɪ.ti/
                    </span>
                  </div>
                  <div
                    style={{ transform: "rotateY(180deg)" }}
                    className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-foreground p-6 text-center text-background"
                  >
                    <p className="text-base font-medium leading-relaxed">
                      The happy chance discovery of something wonderful or useful.
                    </p>
                    <p className="mt-3 text-xs italic opacity-80">
                      &ldquo;Meeting my mentor at that tiny bookshop was pure serendipity.&rdquo;
                    </p>
                  </div>
                </motion.div>
              </div>
              <p className="text-xs text-muted-foreground">
                Real flashcards support keyboard navigation, swipe gestures &amp; SM-2 scheduling.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-surface/40 px-6 py-4 text-xs sm:px-7">
        <span className="text-muted-foreground">
          Full workspace includes 546 words, 9 AI tools &amp; persistent history.
        </span>
        <Link href="/register" className={cn(buttonVariants({ size: "sm" }), "rounded-full px-4")}>
          Create Free Account <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

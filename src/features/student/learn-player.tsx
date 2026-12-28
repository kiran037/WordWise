"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, ProgressBar, difficultyBadgeVariant } from "@/components/ui/primitives";
import { CALM_EASE, FLIP_SPRING } from "@/components/shared/motion";
import { CheckCircle2 } from "lucide-react";
import { SpeakButton } from "@/components/shared/speak-button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import type { EnrichedVocabularyWord } from "@/services/vocabulary.service";

export function LearnSessionPlayer({
  words,
  categoryName,
  pronunciationAccent = "en-US",
  pronunciationRate = 1.0
}: {
  words: EnrichedVocabularyWord[];
  categoryName: string;
  pronunciationAccent?: string;
  pronunciationRate?: number;
}) {
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);

  const current = words[index];

  const go = React.useCallback(
    (nextIdx: number) => {
      const bounded = Math.max(0, Math.min(words.length - 1, nextIdx));
      setFlipped(false);
      setIndex(bounded);
    },
    [words.length]
  );

  // Tactile keyboard shortcuts: Space/Enter flip, ←/→ navigate
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "ArrowRight") {
        go(index + 1);
      } else if (e.key === "ArrowLeft") {
        go(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  if (!current) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-muted-foreground">
          No published words found for this learning session.
        </p>
      </Card>
    );
  }

  const pct = Math.round(((index + 1) / words.length) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{categoryName}</span>
        <span className="tabular-nums">
          Card {index + 1} of {words.length}
        </span>
      </div>
      <ProgressBar value={pct} label="Learning session progress" />

      {/* Interactive Swipeable 3D Flip Flashcard */}
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, x: 24, scale: 0.98 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -24, scale: 0.98 }}
          transition={{ duration: 0.24, ease: CALM_EASE }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragEnd={(_e, info) => {
            if (info.offset.x < -85 && index < words.length - 1) go(index + 1);
            else if (info.offset.x > 85 && index > 0) go(index - 1);
          }}
          className="perspective-1200 touch-pan-y"
        >
          <motion.div
            role="button"
            tabIndex={0}
            aria-label={`${current.word} flashcard. Press Enter or Space to flip.`}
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
            className="relative min-h-[340px] w-full cursor-pointer rounded-[28px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 sm:min-h-[370px]"
          >
            {/* FRONT FACE */}
            <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-[28px] border border-border bg-card p-7 shadow-[var(--shadow-elevated)] sm:p-9">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">{current.part_of_speech}</Badge>
                  <Badge variant={difficultyBadgeVariant(current.difficulty)}>
                    {current.difficulty}
                  </Badge>
                </div>
                {current.category ? <Badge>{current.category.name}</Badge> : null}
              </div>

              <div className="my-auto text-center">
                <h2 className="font-display text-5xl leading-none text-foreground sm:text-6xl">
                  {current.word}
                </h2>
                <div
                  className="mt-4 flex flex-wrap items-center justify-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {current.pronunciation ? (
                    <span className="rounded-full bg-surface px-3.5 py-1 text-sm font-medium text-muted-foreground">
                      {current.pronunciation}
                    </span>
                  ) : null}
                  <SpeakButton
                    text={current.word}
                    lang={pronunciationAccent}
                    rate={pronunciationRate}
                    label="Pronounce"
                    showAccentToggle
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <RotateCw className="h-3.5 w-3.5 text-primary" /> Click card or press Space to reveal
                </span>
                <span className="hidden sm:inline">← → to switch</span>
              </div>
            </div>

            {/* BACK FACE (Dark-mode safe tonal surface) */}
            <div
              style={{ transform: "rotateY(180deg)" }}
              className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-[28px] border border-primary/25 bg-[#141210] p-7 text-[#F6F3EC] shadow-[var(--shadow-elevated)] dark:border-white/12 dark:bg-[#191B24] dark:text-[#F3EFE6] sm:p-9"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-2xl italic">{current.word}</span>
                <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]">
                  {current.part_of_speech}
                </span>
              </div>

              <div className="my-auto space-y-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">
                    Definition
                  </p>
                  <p className="mt-1.5 text-lg font-medium leading-relaxed sm:text-xl">
                    {current.definition}
                  </p>
                </div>
                {current.explanation ? (
                  <p className="text-sm leading-relaxed opacity-80">{current.explanation}</p>
                ) : null}
                <blockquote className="border-l-2 border-ember pl-3.5 text-sm italic opacity-90">
                  &ldquo;{current.example_sentence}&rdquo;
                </blockquote>
              </div>

              <div className="flex items-center justify-between border-t border-background/15 pt-4 text-xs opacity-75">
                <span className="inline-flex items-center gap-1.5">
                  <RotateCw className="h-3.5 w-3.5" /> Tap to flip back
                </span>
                <span>{current.difficulty}</span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Action bar below card */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <LearnToggleButton
          key={`learn-${current.id}`}
          wordId={current.id}
          initialLearned={current.isLearned}
        />
        <BookmarkToggleButton
          key={`bm-${current.id}`}
          wordId={current.id}
          initialBookmarked={current.isBookmarked}
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <Button variant="outline" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button variant="ghost" size="sm" onClick={() => go(0)}>
          <RotateCcw className="h-3.5 w-3.5" /> Restart
        </Button>
        {index === words.length - 1 ? (
          <Button variant="ink" onClick={() => go(0)}>
            <CheckCircle2 className="h-4 w-4" /> Complete · Restart
          </Button>
        ) : (
          <Button onClick={() => go(index + 1)}>
            Next Card <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

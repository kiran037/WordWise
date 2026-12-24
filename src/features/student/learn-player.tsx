"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Eye, EyeOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, ProgressBar, difficultyBadgeVariant } from "@/components/ui/primitives";
import { SpeakButton } from "@/components/shared/speak-button";
import { BookmarkToggleButton, LearnToggleButton } from "@/features/student/word-actions";
import type { EnrichedVocabularyWord } from "@/services/vocabulary.service";

export function LearnSessionPlayer({
  words,
  categoryName
}: {
  words: EnrichedVocabularyWord[];
  categoryName: string;
}) {
  const [index, setIndex] = React.useState(0);
  const [revealed, setRevealed] = React.useState(false);

  const current = words[index];
  if (!current) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm text-muted-foreground">No published words found for this learning session.</p>
      </Card>
    );
  }

  const pct = Math.round(((index + 1) / words.length) * 100);

  function go(nextIdx: number) {
    const bounded = Math.max(0, Math.min(words.length - 1, nextIdx));
    setIndex(bounded);
    setRevealed(false);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{categoryName}</span>
        <span className="tabular-nums">
          Card {index + 1} of {words.length}
        </span>
      </div>
      <ProgressBar value={pct} label="Learning session progress" />

      <Card className="p-8 text-center">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
          <Badge variant="primary">{current.part_of_speech}</Badge>
          <Badge variant={difficultyBadgeVariant(current.difficulty)}>{current.difficulty}</Badge>
          {current.category ? <Badge>{current.category.name}</Badge> : null}
        </div>

        <h2 className="text-4xl font-extrabold tracking-tight">{current.word}</h2>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {current.pronunciation ? (
            <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">
              {current.pronunciation}
            </span>
          ) : null}
          <SpeakButton text={current.word} label="Pronounce" />
        </div>

        <div className="mt-8">
          {revealed ? (
            <CardContent className="space-y-4 rounded-xl bg-muted p-5 text-left">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Definition
                </p>
                <p className="mt-1 text-base font-semibold">{current.definition}</p>
              </div>
              {current.explanation ? (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Explanation
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{current.explanation}</p>
                </div>
              ) : null}
              <div className="rounded-lg border-l-2 border-primary bg-card p-3 text-sm italic">
                &ldquo;{current.example_sentence}&rdquo;
              </div>
              <Button variant="ghost" size="sm" onClick={() => setRevealed(false)}>
                <EyeOff className="h-3.5 w-3.5" /> Hide Details
              </Button>
            </CardContent>
          ) : (
            <Button size="lg" variant="secondary" onClick={() => setRevealed(true)}>
              <Eye className="h-4 w-4" /> Reveal Definition &amp; Example
            </Button>
          )}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 border-t pt-6">
          <LearnToggleButton key={`learn-${current.id}`} wordId={current.id} initialLearned={current.isLearned} />
          <BookmarkToggleButton
            key={`bm-${current.id}`}
            wordId={current.id}
            initialBookmarked={current.isBookmarked}
          />
        </div>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button variant="ghost" size="sm" onClick={() => go(0)}>
          <RotateCcw className="h-3.5 w-3.5" /> Restart
        </Button>
        <Button onClick={() => go(index + 1)} disabled={index === words.length - 1}>
          Next Card <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

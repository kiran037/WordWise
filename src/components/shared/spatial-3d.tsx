"use client";

import * as React from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { RotateCw, Shuffle, Sparkles, Volume2 } from "lucide-react";
import { CALM_EASE, FLIP_SPRING } from "@/components/shared/motion";
import { cn } from "@/lib/utils";

/**
 * Lightweight GPU-accelerated pointer-tracking CSS 3D tilt container.
 * - Zero WebGL overhead; runs at 60fps on desktop and degrades cleanly on touch/reduced-motion.
 */
export function TiltCard({
  children,
  className,
  maxTilt = 6
}: {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rotateY = useSpring(useTransform(x, [0, 1], [-maxTilt, maxTilt]), {
    stiffness: 260,
    damping: 24
  });
  const rotateX = useSpring(useTransform(y, [0, 1], [maxTilt, -maxTilt]), {
    stiffness: 260,
    damping: 24
  });
  const glowBg = useTransform([x, y], ([lx, ly]) => {
    const px = Math.round(Number(lx) * 100);
    const py = Math.round(Number(ly) * 100);
    return `radial-gradient(280px circle at ${px}% ${py}%, rgba(27,77,255,0.09), transparent 70%)`;
  });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width);
    y.set((e.clientY - rect.top) / rect.height);
  }

  function handleLeave() {
    x.set(0.5);
    y.set(0.5);
  }

  return (
    <div className={cn("perspective-1200", className)}>
      <motion.div
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={reduceMotion ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="relative h-full will-change-transform"
      >
        {children}
        {!reduceMotion ? (
          <motion.div
            aria-hidden="true"
            style={{ background: glowBg }}
            className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        ) : null}
      </motion.div>
    </div>
  );
}

interface SpecimenWord {
  word: string;
  ipa: string;
  pos: string;
  level: string;
  category: string;
  definition: string;
  example: string;
  synonyms: string[];
}

const SPECIMEN_DECK: SpecimenWord[] = [
  {
    word: "Eloquent",
    ipa: "/ˈel.ə.kwənt/",
    pos: "Adjective",
    level: "Intermediate",
    category: "Communication",
    definition: "Fluent, vivid, and persuasive in speaking or writing.",
    example: "She delivered an eloquent speech that silenced the entire auditorium.",
    synonyms: ["articulate", "expressive", "poignant"]
  },
  {
    word: "Ephemeral",
    ipa: "/ɪˈfem.ər.əl/",
    pos: "Adjective",
    level: "Advanced",
    category: "Literature & Time",
    definition: "Lasting for a fleeting, remarkably short period of time.",
    example: "Morning mist over the harbor is beautifully ephemeral.",
    synonyms: ["fleeting", "transient", "brief"]
  },
  {
    word: "Resilient",
    ipa: "/rɪˈzɪl.jənt/",
    pos: "Adjective",
    level: "Intermediate",
    category: "Personal Growth",
    definition: "Able to recover swiftly from setbacks or adapt under pressure.",
    example: "Resilient learners treat every mistake as fuel for mastery.",
    synonyms: ["adaptable", "hardy", "buoyant"]
  }
];

/**
 * Interactive 3D floating specimen deck for the Landing hero & Auth showcase.
 * - Real CSS 3D flip (`rotateY(180deg)`) with Framer Motion spring physics.
 * - Pointer-tracking parallax tilt on desktop; clean tap-to-flip on mobile.
 */
export function SpatialWordPrism({ compact = false }: { compact?: boolean }) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = React.useState(0);
  const [flipped, setFlipped] = React.useState(false);

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const tiltY = useSpring(useTransform(px, [0, 1], [-9, 9]), { stiffness: 180, damping: 22 });
  const tiltX = useSpring(useTransform(py, [0, 1], [8, -8]), { stiffness: 180, damping: 22 });

  const current = SPECIMEN_DECK[index] ?? SPECIMEN_DECK[0]!;
  const backOne = SPECIMEN_DECK[(index + 1) % SPECIMEN_DECK.length]!;
  const backTwo = SPECIMEN_DECK[(index + 2) % SPECIMEN_DECK.length]!;

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduceMotion || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  }

  function handleLeave() {
    px.set(0.5);
    py.set(0.5);
  }

  function nextWord(e: React.MouseEvent) {
    e.stopPropagation();
    setFlipped(false);
    setIndex((i) => (i + 1) % SPECIMEN_DECK.length);
  }

  function speak(e: React.MouseEvent) {
    e.stopPropagation();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(current.word);
      u.rate = 0.92;
      window.speechSynthesis.speak(u);
    }
  }

  return (
    <div
      className={cn(
        "perspective-1200 relative mx-auto select-none",
        compact
          ? "h-[280px] w-full max-w-[320px] sm:h-[290px] sm:max-w-[340px]"
          : "h-[330px] w-full max-w-[310px] sm:h-[390px] sm:max-w-[420px]"
      )}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {/* Layered background depth cards */}
      <motion.div
        aria-hidden="true"
        animate={
          reduceMotion
            ? undefined
            : { rotate: -5, x: -10, y: 12, scale: 0.93 }
        }
        transition={{ duration: 0.6, ease: CALM_EASE }}
        className="absolute inset-0 rounded-[28px] border border-border bg-surface/90 shadow-[var(--shadow-card)]"
      >
        <div className="p-6 opacity-35">
          <p className="font-serif text-3xl italic text-foreground">{backTwo.word}</p>
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={
          reduceMotion
            ? undefined
            : { rotate: 4, x: 10, y: 8, scale: 0.96 }
        }
        transition={{ duration: 0.6, ease: CALM_EASE }}
        className="absolute inset-0 rounded-[28px] border border-border bg-card/85 shadow-[var(--shadow-card)]"
      >
        <div className="p-6 opacity-40 text-right">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-primary">
            {backOne.category}
          </p>
        </div>
      </motion.div>

      {/* Primary interactive 3D tilting + flipping specimen card */}
      <motion.div
        style={reduceMotion ? undefined : { rotateX: tiltX, rotateY: tiltY, transformStyle: "preserve-3d" }}
        className="relative h-full w-full will-change-transform"
      >
        <motion.div
          role="button"
          tabIndex={0}
          aria-label={`${current.word} specimen card. Press to flip for definition and example.`}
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
          className="relative h-full w-full cursor-pointer rounded-[28px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
        >
          {/* FRONT FACE */}
          <div className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[28px] border border-border bg-card p-7 shadow-[var(--shadow-elevated)] sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-secondary-foreground">
                <Sparkles className="h-3 w-3" /> {current.category}
              </span>
              <span className="text-[11px] font-semibold text-ember">{current.level}</span>
            </div>

            <div className="my-auto text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {current.pos}
              </p>
              <h3 className="font-display mt-2 text-5xl leading-none text-foreground sm:text-6xl">
                {current.word}
              </h3>
              <button
                type="button"
                onClick={speak}
                aria-label={`Pronounce ${current.word}`}
                className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <Volume2 className="h-3.5 w-3.5 text-primary" />
                <span>{current.ipa}</span>
              </button>
            </div>

            <div className="flex items-center justify-between border-t pt-4 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="h-3 w-3" /> Tap to flip
              </span>
              <button
                type="button"
                onClick={nextWord}
                aria-label="Show next word specimen"
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-foreground transition-colors hover:bg-muted"
              >
                <Shuffle className="h-3 w-3 text-primary" /> Next
              </button>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            style={{ transform: "rotateY(180deg)" }}
            className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[28px] border border-primary/25 bg-foreground p-7 text-background shadow-[var(--shadow-elevated)] sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-2xl italic">{current.word}</span>
              <span className="rounded-full bg-background/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]">
                {current.pos}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">
                  Definition
                </p>
                <p className="mt-1.5 text-base font-medium leading-relaxed sm:text-lg">
                  {current.definition}
                </p>
              </div>
              <blockquote className="border-l-2 border-ember pl-3.5 text-sm italic opacity-85">
                &ldquo;{current.example}&rdquo;
              </blockquote>
              <div className="flex flex-wrap gap-1.5">
                {current.synonyms.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-background/12 px-2.5 py-0.5 text-[11px] font-medium"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-background/15 pt-4 text-[11px] opacity-75">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="h-3 w-3" /> Tap to return
              </span>
              <button
                type="button"
                onClick={nextWord}
                className="inline-flex items-center gap-1.5 rounded-full bg-background/12 px-2.5 py-1 text-background transition-colors hover:bg-background/20"
              >
                <Shuffle className="h-3 w-3" /> Next word
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}

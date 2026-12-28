"use client";

import * as React from "react";
import { Loader2, Square, Volume2, VolumeX } from "lucide-react";
import {
  playPronunciation,
  stopActivePronunciation,
  type PronunciationAccent
} from "@/lib/audio/pronunciation-player";
import { cn } from "@/lib/utils";

/**
 * High-clarity English pronunciation button backed by:
 * 1. Studio neural WAV audio (`/api/audio/pronounce` — Gemini TTS, cached 30 days)
 * 2. Quality-ranked native Web Speech API fallback (never robotic novelty voices)
 *
 * Features loading / playing / stop / error states and zero overlapping playback.
 */
export function SpeakButton({
  text,
  lang = "en-US",
  rate = 1.0,
  label = "Listen",
  autoPlay = false,
  showAccentToggle = false,
  className
}: {
  text: string;
  lang?: string;
  rate?: number;
  label?: string;
  autoPlay?: boolean;
  showAccentToggle?: boolean;
  className?: string;
}) {
  const initialAccent: PronunciationAccent =
    lang.toLowerCase() === "en-gb" || lang.toLowerCase() === "uk" ? "en-GB" : "en-US";
  const [overrideAccent, setOverrideAccent] = React.useState<PronunciationAccent | null>(null);
  const accent = overrideAccent ?? initialAccent;
  const [status, setStatus] = React.useState<"idle" | "loading" | "playing" | "error">("idle");
  const errorTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
      if (status === "playing" || status === "loading") {
        stopActivePronunciation();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trigger = React.useCallback(
    (targetAccent: PronunciationAccent) => {
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
      void playPronunciation({
        word: text,
        accent: targetAccent,
        rate,
        onStateChange: (next) => {
          setStatus(next);
          if (next === "error") {
            errorTimerRef.current = window.setTimeout(() => setStatus("idle"), 2600);
          }
        }
      });
    },
    [text, rate]
  );

  const onClick = React.useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (status === "playing" || status === "loading") {
        stopActivePronunciation();
        setStatus("idle");
        return;
      }
      trigger(accent);
    },
    [status, accent, trigger]
  );

  const onAccentSwitch = React.useCallback(
    (nextAccent: PronunciationAccent, e: React.MouseEvent) => {
      e.stopPropagation();
      setOverrideAccent(nextAccent);
      trigger(nextAccent);
    },
    [trigger]
  );

  React.useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setTimeout(() => trigger(accent), 300);
    return () => window.clearTimeout(timer);
    // Only auto-play when word changes or autoPlay enables
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, text]);

  const displayLabel =
    status === "loading"
      ? "Loading…"
      : status === "playing"
        ? "Stop"
        : status === "error"
          ? "Retry"
          : label;

  return (
    <div
      className="inline-flex items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={
          status === "playing"
            ? `Stop pronunciation of ${text}`
            : `Listen to ${accent === "en-GB" ? "British" : "American"} pronunciation of ${text}`
        }
        aria-pressed={status === "playing"}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          status === "playing" && "border-primary bg-secondary text-primary",
          status === "error" && "border-destructive/40 text-destructive",
          className
        )}
      >
        {status === "loading" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
        ) : status === "playing" ? (
          <Square className="h-3 w-3 fill-current" />
        ) : status === "error" ? (
          <VolumeX className="h-3.5 w-3.5" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-primary" />
        )}
        <span>{displayLabel}</span>
      </button>

      {showAccentToggle ? (
        <div
          className="inline-flex rounded-lg border border-input bg-surface p-0.5 text-[10px] font-semibold"
          role="group"
          aria-label="Pronunciation accent"
        >
          {(["en-US", "en-GB"] as const).map((code) => {
            const active = accent === code;
            return (
              <button
                key={code}
                type="button"
                onClick={(e) => onAccentSwitch(code, e)}
                aria-pressed={active}
                title={code === "en-US" ? "American English" : "British English"}
                className={cn(
                  "rounded-md px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {code === "en-US" ? "US" : "UK"}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

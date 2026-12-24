"use client";

import * as React from "react";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function SpeakButton({
  text,
  lang = "en-US",
  rate = 0.92,
  label = "Listen",
  autoPlay = false,
  className
}: {
  text: string;
  lang?: string;
  rate?: number;
  label?: string;
  autoPlay?: boolean;
  className?: string;
}) {
  const [status, setStatus] = React.useState<"idle" | "unsupported">("idle");

  const speak = React.useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus("unsupported");
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    window.speechSynthesis.speak(u);
  }, [text, lang, rate]);

  React.useEffect(() => {
    if (!autoPlay) return;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const timer = window.setTimeout(() => speak(), 250);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [autoPlay, speak]);

  return (
    <button
      type="button"
      onClick={speak}
      aria-label={`Listen to pronunciation of ${text}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <Volume2 className="h-3.5 w-3.5 text-primary" />
      <span>{status === "unsupported" ? "Unavailable" : label}</span>
    </button>
  );
}

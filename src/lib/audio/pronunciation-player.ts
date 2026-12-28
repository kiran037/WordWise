"use client";

/**
 * Unified, single-active-track English pronunciation player for WordWise.
 *
 * Hierarchy:
 * 1. Studio neural WAV audio served via same-origin `/api/audio/pronounce`
 *    (Gemini TTS on apps/api, cached in-memory + 30-day HTTP immutable + Blob URL map).
 * 2. Quality-ranked native Web Speech API fallback (only if remote TTS is unavailable):
 *    - Awaits `voiceschanged` so Chrome doesn't return an empty voice list.
 *    - Picks the highest-quality matching accent voice (Natural/Neural/Enhanced/Google/Samantha/Daniel).
 *    - Actively avoids metallic/novelty voices (Fred, Zarvox, Compact, eSpeak, etc.).
 *    - Defaults to `rate = 1.0` to avoid time-stretch distortion.
 *
 * Guarantees ZERO overlapping audio across cards/buttons.
 */

export type PronunciationAccent = "en-US" | "en-GB";

const blobCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;
let activeSessionId = 0;
let activeStopCallback: (() => void) | null = null;

const BAD_VOICE_RE = /fred|zarvox|bad news|bells|boing|albert|whisper|espeak|trinoids|deranged|bubbles|cellos|good news|jester|organ|superstar|compact/i;
const PREMIUM_VOICE_RE = /natural|neural|enhanced|premium|siri|google us english|google uk english|samantha|ava|allison|aria|jenny|daniel|serena|oliver|karen|moira|martha|arthur/i;

function normalizeAccent(lang?: string): PronunciationAccent {
  const s = (lang ?? "en-US").trim().toLowerCase();
  if (s === "en-gb" || s === "uk" || s === "gb") return "en-GB";
  return "en-US";
}

export function stopActivePronunciation(): void {
  activeSessionId += 1;
  activeAbort?.abort();
  activeAbort = null;
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (activeStopCallback) {
    const cb = activeStopCallback;
    activeStopCallback = null;
    cb();
  }
}

function getVoicesReady(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", finish);
    window.setTimeout(finish, 400);
  });
}

function rankVoice(v: SpeechSynthesisVoice, target: PronunciationAccent): number {
  const name = v.name || "";
  const lang = (v.lang || "").toLowerCase().replace("_", "-");
  const targetLow = target.toLowerCase();
  let score = 0;

  if (BAD_VOICE_RE.test(name)) score -= 100;
  if (lang === targetLow) score += 40;
  else if (lang.startsWith("en-")) score += 10;
  else return -1000;

  if (PREMIUM_VOICE_RE.test(name)) score += 35;
  if (!v.localService) score += 12; // Cloud neural voices in Chrome/Edge sound far clearer
  if (target === "en-GB" && /uk|british|daniel|serena|oliver|arthur|martha/i.test(name)) score += 20;
  if (target === "en-US" && /us|american|samantha|ava|aria|jenny|allison/i.test(name)) score += 20;

  return score;
}

async function speakFallback(
  text: string,
  accent: PronunciationAccent,
  rate: number,
  sessionId: number,
  onStart: () => void,
  onEnd: () => void,
  onError: () => void
): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    onError();
    return;
  }

  const voices = await getVoicesReady();
  if (sessionId !== activeSessionId) return;

  const ranked = voices
    .map((v) => ({ v, score: rankVoice(v, accent) }))
    .filter((x) => x.score > -50)
    .sort((a, b) => b.score - a.score);

  const chosen = ranked[0]?.v ?? null;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = accent;
  if (chosen) u.voice = chosen;
  // Keep rate at 1.0 when user left default 0.92/1.0 to avoid robotic time-stretch distortion
  const cleanRate = Math.abs(rate - 0.92) < 0.03 ? 1.0 : Math.max(0.75, Math.min(1.25, rate));
  u.rate = cleanRate;
  u.pitch = 1.0;
  u.volume = 1.0;

  u.onstart = () => {
    if (sessionId === activeSessionId) onStart();
  };
  u.onend = () => {
    if (sessionId === activeSessionId) {
      activeStopCallback = null;
      onEnd();
    }
  };
  u.onerror = () => {
    if (sessionId === activeSessionId) {
      activeStopCallback = null;
      onError();
    }
  };

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(u);
    // Some browsers never fire `onstart` reliably for short words — mark playing immediately
    onStart();
  } catch {
    onError();
  }
}

export async function playPronunciation(params: {
  word: string;
  accent?: string;
  rate?: number;
  onStateChange: (state: "loading" | "playing" | "idle" | "error", source?: "studio" | "browser") => void;
}): Promise<void> {
  const cleanWord = params.word.trim().replace(/\s+/g, " ");
  if (!cleanWord) return;
  const accent = normalizeAccent(params.accent);
  const rate = params.rate ?? 1.0;
  const cacheKey = `${accent}:${cleanWord.toLowerCase()}`;

  // Stop anything currently playing before starting the new word
  stopActivePronunciation();
  const sessionId = ++activeSessionId;
  activeStopCallback = () => params.onStateChange("idle");

  // 1. Instant replay from in-session Blob URL cache
  let blobUrl = blobCache.get(cacheKey);
  if (!blobUrl) {
    params.onStateChange("loading");
    const controller = new AbortController();
    activeAbort = controller;
    const timer = window.setTimeout(() => controller.abort(), 9_000);
    try {
      const res = await fetch(
        `/api/audio/pronounce?word=${encodeURIComponent(cleanWord)}&accent=${encodeURIComponent(accent)}`,
        { signal: controller.signal }
      );
      if (sessionId !== activeSessionId) return;
      if (res.ok && (res.headers.get("content-type") ?? "").includes("audio/")) {
        const blob = await res.blob();
        if (blob.size > 1000) {
          blobUrl = URL.createObjectURL(blob);
          if (blobCache.size > 150) {
            const oldest = blobCache.keys().next().value;
            if (oldest) {
              const oldUrl = blobCache.get(oldest);
              if (oldUrl) URL.revokeObjectURL(oldUrl);
              blobCache.delete(oldest);
            }
          }
          blobCache.set(cacheKey, blobUrl);
        }
      }
    } catch {
      // Fall through cleanly to ranked browser voice fallback
    } finally {
      window.clearTimeout(timer);
      if (activeAbort === controller) activeAbort = null;
    }
  }

  if (sessionId !== activeSessionId) return;

  // 2. Play studio neural WAV if available
  if (blobUrl) {
    try {
      const audio = new Audio(blobUrl);
      audio.preload = "auto";
      audio.volume = 1.0;
      if (Math.abs(rate - 1.0) > 0.04 && Math.abs(rate - 0.92) > 0.03) {
        audio.playbackRate = Math.max(0.75, Math.min(1.25, rate));
      }
      activeAudio = audio;
      audio.onended = () => {
        if (sessionId === activeSessionId) {
          activeAudio = null;
          activeStopCallback = null;
          params.onStateChange("idle", "studio");
        }
      };
      audio.onerror = () => {
        if (sessionId === activeSessionId) {
          activeAudio = null;
          void speakFallback(
            cleanWord,
            accent,
            rate,
            sessionId,
            () => params.onStateChange("playing", "browser"),
            () => params.onStateChange("idle", "browser"),
            () => params.onStateChange("error")
          );
        }
      };
      await audio.play();
      if (sessionId === activeSessionId) {
        params.onStateChange("playing", "studio");
      }
      return;
    } catch {
      // Autoplay blocked or decoding failed — fall back cleanly
      activeAudio = null;
    }
  }

  // 3. Quality-ranked browser speech fallback
  await speakFallback(
    cleanWord,
    accent,
    rate,
    sessionId,
    () => params.onStateChange("playing", "browser"),
    () => params.onStateChange("idle", "browser"),
    () => params.onStateChange("error")
  );
}

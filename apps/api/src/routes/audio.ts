import { Router } from "express";
import { getApiEnv } from "../config/env.js";
import { ApiError, asyncRoute } from "../lib/errors.js";
import { createRateLimiter } from "../lib/rate-limit.js";

/**
 * Studio-quality English pronunciation endpoint powered by Gemini Neural TTS
 * (`gemini-2.5-flash-preview-tts`, fallback `gemini-3.1-flash-tts-preview`).
 *
 * - Strictly server-side: GEMINI_API_KEY is NEVER exposed to browsers.
 * - Generates exact, dictionary-clear 24 kHz 16-bit mono WAV audio for US & UK accents.
 * - L1 bounded LRU cache (300 clips, ~18 MB cap) + singleflight deduplication so each
 *   word/accent pair is synthesized ONCE and replayed in < 1 ms.
 * - Returns 30-day immutable browser/CDN cache headers.
 */

export const audioRouter = Router();
audioRouter.use(createRateLimiter({ name: "audio", windowMs: 60_000, maxRequests: 60 }));

type AccentCode = "en-US" | "en-GB";

const WORD_REGEX = /^[a-zA-Z][a-zA-Z\s'-]{0,39}$/;
const MAX_CACHE_ENTRIES = 300;
const TTS_MODELS = ["gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"] as const;
const TTS_TIMEOUT_MS = 10_000;

const ACCENT_CONFIG: Record<AccentCode, { voiceName: string; promptLabel: string }> = {
  "en-US": {
    voiceName: "Kore",
    promptLabel: "neutral standard American English dictionary accent"
  },
  "en-GB": {
    voiceName: "Aoede",
    promptLabel: "neutral standard British English (Received Pronunciation) dictionary accent"
  }
};

interface CachedAudio {
  wav: Buffer;
  model: string;
  accent: AccentCode;
}

const audioCache = new Map<string, CachedAudio>();
const inFlight = new Map<string, Promise<CachedAudio>>();

function normalizeAccent(raw: unknown): AccentCode {
  const s = String(raw ?? "en-US").trim().toLowerCase();
  if (s === "en-gb" || s === "gb" || s === "uk") return "en-GB";
  return "en-US";
}

/**
 * Wraps raw signed 16-bit little-endian mono PCM bytes into a standard RIFF/WAV
 * container playable natively by Chrome, Safari, iOS, Android, Firefox, and Edge.
 */
function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const blockAlign = (channels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string): number {
  const m = mimeType.match(/rate=(\d+)/i);
  const parsed = m?.[1] ? Number(m[1]) : 24000;
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000 ? parsed : 24000;
}

async function synthesizeWord(word: string, accent: AccentCode, apiKey: string): Promise<CachedAudio> {
  const cfg = ACCENT_CONFIG[accent];
  const prompt = `Pronounce only the following English word clearly in a ${cfg.promptLabel}. Say nothing else: ${word}`;

  let lastErr: Error | null = null;
  for (const model of TTS_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: cfg.voiceName }
                }
              }
            }
          }),
          signal: AbortSignal.timeout(TTS_TIMEOUT_MS)
        }
      );

      if (!res.ok) {
        lastErr = new Error(`TTS HTTP ${res.status}`);
        continue;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
        }>;
      };
      const inline = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) {
        lastErr = new Error("TTS response contained no audio bytes.");
        continue;
      }

      const raw = Buffer.from(inline.data, "base64");
      if (raw.length < 1000) {
        lastErr = new Error("TTS audio payload was unexpectedly short.");
        continue;
      }

      const mime = (inline.mimeType ?? "audio/L16;rate=24000").toLowerCase();
      const wav = mime.includes("wav") ? raw : pcmToWav(raw, parseSampleRate(mime), 1, 16);
      return { wav, model, accent };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error("TTS generation failed.");
    }
  }

  throw lastErr ?? new Error("Pronunciation synthesis unavailable.");
}

audioRouter.get(
  "/pronounce",
  asyncRoute(async (req, res) => {
    const rawWord = String(req.query.word ?? "").trim().replace(/\s+/g, " ");
    if (!WORD_REGEX.test(rawWord)) {
      throw new ApiError(400, "INVALID_WORD", "Provide a valid English word (1–40 letters).");
    }
    const accent = normalizeAccent(req.query.accent);
    const cacheKey = `${accent}:${rawWord.toLowerCase()}`;

    const env = getApiEnv();
    if (!env.isGeminiConfigured) {
      throw new ApiError(503, "TTS_UNCONFIGURED", "Pronunciation audio service is not configured.");
    }

    let entry = audioCache.get(cacheKey);
    let cacheState: "hit" | "miss" = "hit";

    if (!entry) {
      cacheState = "miss";
      let pending = inFlight.get(cacheKey);
      if (!pending) {
        pending = synthesizeWord(rawWord, accent, env.geminiApiKey)
          .then((result) => {
            if (audioCache.size >= MAX_CACHE_ENTRIES) {
              const oldest = audioCache.keys().next().value;
              if (oldest !== undefined) audioCache.delete(oldest);
            }
            audioCache.set(cacheKey, result);
            return result;
          })
          .finally(() => {
            inFlight.delete(cacheKey);
          });
        inFlight.set(cacheKey, pending);
      }
      try {
        entry = await pending;
      } catch {
        throw new ApiError(502, "TTS_FAILED", "Could not generate pronunciation audio right now.");
      }
    } else {
      // Refresh LRU order
      audioCache.delete(cacheKey);
      audioCache.set(cacheKey, entry);
    }

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(entry.wav.length));
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=2592000, immutable");
    res.setHeader("X-Audio-Source", entry.model);
    res.setHeader("X-Audio-Accent", entry.accent);
    res.setHeader("X-Audio-Cache", cacheState);
    res.status(200).send(entry.wav);
  })
);

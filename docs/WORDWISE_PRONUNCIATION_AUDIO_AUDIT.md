# WordWise — Pronunciation Audio Quality Audit & Fix Report

**Date:** 2026-12-29  
**Root Cause:** WordWise relied exclusively on unconfigured browser `window.speechSynthesis` with no voice selection (`u.voice`), no `voiceschanged` wait, and a distorted fractional `rate = 0.92`.

---

## 1. Existing Audio Pipeline Audit (7 Confirmed Issues)

1. **Zero studio/human-voice audio:** `src/components/shared/speak-button.tsx` passed raw text straight to `window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))`, causing robotic, metallic OS-default voices.
2. **No voice selection:** Never called `speechSynthesis.getVoices()` to rank natural/neural voices (`Natural`, `Neural`, `Enhanced`, `Google US/UK English`, `Samantha`, `Daniel`, etc.).
3. **No `voiceschanged` listener:** Chrome initially returns an empty voice list before async load.
4. **Fractional `rate = 0.92` distortion:** Non-`1.0` default rates caused warbly/slurred time-stretching artifacts on browser TTS engines.
5. **No playback UX states:** Clicking `Listen` showed zero loading, playing, stop, or error feedback, inviting overlapping rapid clicks.
6. **Dropped accent preferences:** Dashboard (`Word of the Day`) and Flashcards (`/learn`) hardcoded `"en-US"` and `0.92` instead of passing the user's saved `user_settings.pronunciation_accent` / `pronunciation_rate`.
7. **Inline duplicate in `spatial-3d.tsx`:** The landing page 3D specimen card bypassed `SpeakButton` entirely and didn't even set `u.lang`.

---

## 2. Live Provider Evaluation

| Provider Evaluated | Live Test Result | Decision |
| --- | --- | --- |
| **Free Dictionary API (`api.dictionaryapi.dev`)** | Returned JSON for 18/18 words, **but every tested MP3 URL returned `404 text/html`** (`affect-1-au.mp3`, `affect-1-uk.mp3`, `abbreviate-1-us.mp3`, `eloquent-uk.mp3`, `ephemeral-us.mp3`, `resilient-us.mp3`). | **Rejected** (dead CDN mirror) |
| **Wikimedia Commons API** | `En-us-subtle.ogg` existed (`10.3 KB`), but `En-us-eloquent.ogg`, `En-uk-eloquent.ogg`, and `En-us-affect.ogg` were `MISSING`. | **Rejected** as primary (sparse coverage) |
| **Gemini Neural TTS (`@google/genai` REST)** | **Already configured via existing `GEMINI_API_KEY`!** `gemini-2.5-flash-preview-tts` & `gemini-3.1-flash-tts-preview` returned clean **24 kHz 16-bit mono PCM** (~1.2–1.4s word-only speech!). `gemini-3.8-flash-lite-tts` read the instruction prompt (`7.76s`). | **Selected** (`2.5-flash-preview-tts` → fallback `3.1-flash-tts-preview`) |
| **Ranked Web Speech API** | Works offline/fallback when properly awaiting `voiceschanged`, filtering novelty voices, and using `rate = 1.0`. | **Selected as Tier-2 fallback** |

---

## 3. Architecture Implemented

- **Backend TTS Service (`apps/api/src/routes/audio.ts`, mounted at `/api/v1/audio/pronounce`):**
  - Strictly validates `word` (`/^[a-zA-Z][a-zA-Z\s'-]{0,39}$/` — prevents SSRF/prompt injection) and `accent` (`en-US` | `en-GB`).
  - Rate-limited (`60 req/min`), zero secrets exposed to browsers.
  - Distinct human-like neural voices: **`Kore`** (`en-US`, neutral American dictionary accent) and **`Aoede`** (`en-GB`, neutral British Received Pronunciation).
  - Pure 25-line **`pcmToWav()`** wraps raw signed 16-bit little-endian mono PCM into a standard 44-byte RIFF/WAV header playable natively across Chrome, Safari, iOS, Android, Firefox, and Edge (**zero `ffmpeg`/new dependencies**).
  - Automatic failover: `gemini-2.5-flash-preview-tts` → `gemini-3.1-flash-tts-preview`.
  - **Bounded L1 LRU cache** (`300` WAV clips, ~18 MB cap) + **singleflight deduplication** + `Cache-Control: public, max-age=2592000, immutable` (30 days) + `Accept-Ranges: bytes`.
- **Same-Origin Next.js Proxy (`src/app/api/audio/pronounce/route.ts`):** Eliminates CORS friction and forwards cached studio WAV headers cleanly.
- **Global Single-Player Manager (`src/lib/audio/pronunciation-player.ts`):**
  - In-session Blob URL cache (`0 ms` repeat replay).
  - Guarantees **zero overlapping audio** (aborts previous fetch, pauses previous `<audio>`, cancels `speechSynthesis`).
  - Ranked browser TTS fallback (`voiceschanged` safe, penalizes `Fred`/`Zarvox`/`Compact`/`eSpeak`/etc., prioritizes `Natural`/`Neural`/`Enhanced`/`Google`/`Samantha`/`Daniel`, defaults `rate = 1.0`).
- **Upgraded `SpeakButton` (`src/components/shared/speak-button.tsx`):**
  - Clear **`Listen` → `Loading…` → `Stop` → `Retry`** states with accessible `aria-label`/`aria-pressed`.
  - Compact **`US` / `UK` accent toggle** enabled on **Word Detail** (`/vocabulary/[slug]`) and **Flashcards** (`/learn`).
  - Propagated saved user preferences (`pronunciation_accent`, `pronunciation_rate`) into **Dashboard**, **Word Detail**, and **Flashcards**, and updated **Landing 3D Prism** (`spatial-3d.tsx`) to use the same studio player.

---

## 4. Live End-to-End Verification Matrix

Tested directly against compiled `apps/api/dist/server.js`:

| Word / Test | Accent | HTTP | Model / Cache | Latency | Audio Verification |
| --- | --- | :---: | --- | ---: | --- |
| `https://evil.com/x` | `en-US` | **`400`** | Rejected | — | Input validation passed |
| `affect` (short) | `en-US` | **`200`** | `gemini-2.5-flash-preview-tts` (`miss`) | `2,260 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.21 s` (`58,170 B`) |
| `accommodate` (long) | `en-US` | **`200`** | `gemini-3.1-flash-tts-preview` *(auto-failover)* | `4,639 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.44 s` (`69,164 B`) |
| `subtle` (silent `b`) | `en-US` | **`200`** | `gemini-3.1-flash-tts-preview` (`miss`) | `2,917 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.32 s` (`63,404 B`) |
| `epitome` (stress) | `en-GB` | **`200`** | `gemini-2.5-flash-preview-tts` (`miss`) | `2,901 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.33 s` (`63,930 B`) |
| `schedule` (UK) | `en-GB` | **`200`** | `gemini-2.5-flash-preview-tts` (`miss`) | `2,705 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.29 s` (`62,010 B`) |
| `eloquent` | `en-US` | **`200`** | `gemini-2.5-flash-preview-tts` (`miss`) | `2,120 ms` | `RIFF/WAVE`, 24 kHz, 16-bit mono, `1.21 s` (`58,170 B`) |
| `eloquent` (repeat) | `en-US` | **`200`** | **L1 Cache `hit`** | **`2.13 ms`** | `Cache-Control: public, max-age=2592000, immutable` |
| `resilient` × 3 concurrent | `en-US` | **`200 × 3`** | **Singleflight dedup** | `4,008 ms` total | All 3 received identical `74,924 B` WAV |

---

## 5. Build, Lint & Test Verification

- `npm run typecheck`: **PASS** (`0` errors)
- `npm run lint`: **PASS** (`0` errors, `0` warnings)
- `npm test`: **PASS** (`21/21`)
- `npm run test:api`: **PASS** (`16/16`)
- `npm run build:api` & `npm run build:web`: **PASS** (includes new route `/api/audio/pronounce`)

---

## 6. Remaining Limitations & Optional Upgrade

- **Cold first synthesis latency (~2.1–4.6 s):** Because the audio is generated on first click per word/accent, subsequent plays hit L1 memory (`2.1 ms`), browser Blob cache (`0 ms`), or CDN cache (30 days). Optionally pre-warming the 546-word catalog into a public Supabase Storage bucket (`wordwise-audio`) eliminates even cold-start synthesis across server restarts and redeploys.
- **Gemini Free Tier quota:** Heavy bursts of unique uncached words share your `GEMINI_API_KEY` quota; if rate-limited, the client automatically falls back to the quality-ranked native voice selector.
- **Human ear QA:** Binary `RIFF/WAVE` integrity, durations (`1.21–1.44 s`), sample rates (`24 kHz`), and headers were verified programmatically; listen to a few US/UK words in your browser once deployed to confirm subjective clarity on your device speakers.

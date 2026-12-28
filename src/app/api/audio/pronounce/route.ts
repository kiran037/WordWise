import { NextRequest, NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/backend-client";

const WORD_REGEX = /^[a-zA-Z][a-zA-Z\s'-]{0,39}$/;

/**
 * Same-origin proxy to Express `GET /api/v1/audio/pronounce`.
 * - Avoids browser CORS issues & keeps GEMINI_API_KEY strictly on apps/api.
 * - Forwards studio WAV bytes with 30-day immutable caching headers.
 */
export async function GET(req: NextRequest) {
  const word = (req.nextUrl.searchParams.get("word") ?? "").trim().replace(/\s+/g, " ");
  const accentRaw = (req.nextUrl.searchParams.get("accent") ?? "en-US").trim();
  const accent = accentRaw.toLowerCase() === "en-gb" ? "en-GB" : "en-US";

  if (!WORD_REGEX.test(word)) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_WORD", message: "Invalid English word." } },
      { status: 400 }
    );
  }

  const target = `${getBackendApiBaseUrl()}/api/v1/audio/pronounce?word=${encodeURIComponent(word)}&accent=${encodeURIComponent(accent)}`;

  try {
    const res = await fetch(target, {
      cache: "force-cache",
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(12_000)
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: { code: "TTS_UNAVAILABLE", message: "Pronunciation audio unavailable." } },
        { status: res.status >= 500 ? 503 : res.status }
      );
    }

    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": String(buf.byteLength),
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=2592000, immutable",
        "X-Audio-Source": res.headers.get("x-audio-source") ?? "gemini-tts",
        "X-Audio-Accent": res.headers.get("x-audio-accent") ?? accent,
        "X-Audio-Cache": res.headers.get("x-audio-cache") ?? "proxy"
      }
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "TTS_UNAVAILABLE", message: "Pronunciation audio unreachable." } },
      { status: 503 }
    );
  }
}

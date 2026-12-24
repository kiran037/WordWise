import crypto from "node:crypto";
import { getBackendApiBaseUrl } from "@/lib/api/backend-client";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authenticated SSE streaming proxy:
 * Browser → Next.js (/api/ai/tutor/stream) → Express (/api/v1/ai/tutor/stream) → Gemini.
 *
 * - Keeps all API credentials and Gemini keys strictly on apps/api.
 * - Forwards the caller's verified Supabase session Bearer token.
 * - Propagates browser abort (`req.signal`) upstream to stop token generation immediately.
 */
export async function POST(req: Request) {
  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  const startedAt = Date.now();

  let token: string | undefined;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { session }
    } = await supabase.auth.getSession();
    token = session?.access_token;
  } catch {
    return Response.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Session unavailable." }, requestId },
      { status: 401 }
    );
  }

  if (!token) {
    return Response.json(
      {
        ok: false,
        error: { code: "UNAUTHENTICATED", message: "Please sign in to use the AI Tutor." },
        requestId
      },
      { status: 401 }
    );
  }

  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return Response.json(
      { ok: false, error: { code: "INVALID_INPUT", message: "Invalid request body." }, requestId },
      { status: 400 }
    );
  }

  console.info(`[WordWise Stream Proxy] start requestId=${requestId}`);

  try {
    const upstream = await fetch(`${getBackendApiBaseUrl()}/api/v1/ai/tutor/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        Authorization: `Bearer ${token}`,
        "X-Request-Id": requestId
      },
      body: bodyText,
      cache: "no-store",
      signal: req.signal
    });

    if (!upstream.ok || !upstream.body) {
      const errBody = await upstream.text().catch(() => "");
      console.warn(
        `[WordWise Stream Proxy] upstream-fail requestId=${requestId} status=${upstream.status} durationMs=${Date.now() - startedAt}`
      );
      return new Response(
        errBody ||
          JSON.stringify({
            ok: false,
            error: {
              code: upstream.status === 401 ? "UNAUTHENTICATED" : "BACKEND_UNAVAILABLE",
              message: "Could not start AI Tutor stream."
            },
            requestId
          }),
        {
          status: upstream.status >= 400 ? upstream.status : 502,
          headers: { "Content-Type": "application/json", "X-Request-Id": requestId }
        }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
        "X-Request-Id": requestId
      }
    });
  } catch (err) {
    if (req.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    console.warn(
      `[WordWise Stream Proxy] fail requestId=${requestId} durationMs=${Date.now() - startedAt} code=BACKEND_UNAVAILABLE`
    );
    return Response.json(
      {
        ok: false,
        error: {
          code: "BACKEND_UNAVAILABLE",
          message:
            err instanceof Error && err.name === "AbortError"
              ? "AI request timed out."
              : "The WordWise AI backend API is currently unreachable. Ensure `npm run dev:api` is running on port 4000."
        },
        requestId
      },
      { status: 503 }
    );
  }
}

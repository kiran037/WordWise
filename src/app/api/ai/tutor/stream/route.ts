import crypto from "node:crypto";
import { getBackendApiBaseUrl } from "@/lib/api/backend-client";
import { getVerifiedServerAccessToken } from "@/lib/supabase/server-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Authenticated SSE streaming proxy:
 * Browser → Next.js (/api/ai/tutor/stream) → Express (/api/v1/ai/tutor/stream) → Gemini.
 *
 * - Proactively refreshes expiring/expired Supabase SSR tokens before forwarding.
 * - Retries exactly ONCE with a forced refresh on 401 UNAUTHENTICATED (never config mismatch).
 * - Keeps all API credentials and Gemini keys strictly on apps/api.
 * - Propagates browser abort (`req.signal`) upstream to stop token generation immediately.
 */
export async function POST(req: Request) {
  const requestId = req.headers.get("x-request-id") || crypto.randomUUID();
  const startedAt = Date.now();

  const tokenRes = await getVerifiedServerAccessToken({
    source: "stream-proxy",
    requestId
  });

  if (!tokenRes.accessToken) {
    return Response.json(
      {
        ok: false,
        error: {
          code: "UNAUTHENTICATED",
          message: "Please sign in again to use the AI Tutor."
        },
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

  const targetUrl = `${getBackendApiBaseUrl()}/api/v1/ai/tutor/stream`;
  const callUpstream = (token: string) =>
    fetch(targetUrl, {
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

  try {
    let upstream = await callUpstream(tokenRes.accessToken);

    // Retry ONCE with forced token refresh if Express returned 401 UNAUTHENTICATED
    if (upstream.status === 401) {
      const errText = await upstream.text().catch(() => "");
      let errCode = "UNAUTHENTICATED";
      try {
        const parsed = JSON.parse(errText) as { error?: { code?: string } };
        errCode = parsed?.error?.code ?? errCode;
      } catch {
        // leave default
      }

      if (errCode === "UNAUTHENTICATED") {
        const retryToken = await getVerifiedServerAccessToken({
          source: "stream-proxy-retry",
          requestId,
          forceRefresh: true
        });
        if (retryToken.accessToken) {
          upstream = await callUpstream(retryToken.accessToken);
        } else {
          console.warn(
            `[WordWise Auth] boundary=stream-proxy-resp requestId=${requestId} ` +
              `headerPresent=true httpStatus=401 category=${retryToken.failureCategory}`
          );
          return new Response(
            errText ||
              JSON.stringify({
                ok: false,
                error: { code: "UNAUTHENTICATED", message: "Please sign in again to use the AI Tutor." },
                requestId
              }),
            { status: 401, headers: { "Content-Type": "application/json", "X-Request-Id": requestId } }
          );
        }
      } else {
        console.warn(
          `[WordWise Auth] boundary=stream-proxy-resp requestId=${requestId} ` +
            `headerPresent=true httpStatus=401 category=${errCode}`
        );
        return new Response(
          errText ||
            JSON.stringify({
              ok: false,
              error: { code: errCode, message: "Authentication configuration error on the API server." },
              requestId
            }),
          { status: 401, headers: { "Content-Type": "application/json", "X-Request-Id": requestId } }
        );
      }
    }

    if (!upstream.ok || !upstream.body) {
      const errBody = await upstream.text().catch(() => "");
      console.warn(
        `[WordWise Auth] boundary=stream-proxy-resp requestId=${requestId} ` +
          `headerPresent=true httpStatus=${upstream.status} durationMs=${Date.now() - startedAt}`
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
              : "The WordWise AI backend API is currently unreachable."
        },
        requestId
      },
      { status: 503 }
    );
  }
}

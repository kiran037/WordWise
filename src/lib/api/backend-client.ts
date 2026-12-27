import "server-only";

import { getVerifiedServerAccessToken } from "@/lib/supabase/server-token";

/**
 * Server-side HTTP client for calling the standalone WordWise Node.js REST API (`apps/api`).
 * - Retrieves a fresh Supabase access token (proactively refreshing if expiring/expired).
 * - Retries exactly ONCE with a forced session refresh if Express returns 401 UNAUTHENTICATED.
 * - Never exposes service-role credentials, tokens, or API secrets to the browser or logs.
 */

export interface BackendApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string; details?: unknown };
  requestId?: string | null;
}

export function getBackendApiBaseUrl(): string {
  return (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
}

async function executeFetch<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    timeoutMs?: number;
    requestId?: string;
    accessToken?: string | null;
  }
): Promise<{ status: number; json: BackendApiResponse<T> }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.requestId) headers["X-Request-Id"] = options.requestId;
  if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    const res = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: controller.signal
    });
    const json = (await res.json()) as BackendApiResponse<T>;
    return { status: res.status, json };
  } catch (err) {
    return {
      status: controller.signal.aborted ? 504 : 503,
      json: {
        ok: false,
        error: {
          code: controller.signal.aborted ? "BACKEND_TIMEOUT" : "BACKEND_UNREACHABLE",
          message:
            err instanceof Error ? err.message : "Could not reach the WordWise backend API service."
        }
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function callBackendApi<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    body?: unknown;
    requireSession?: boolean;
    timeoutMs?: number;
    requestId?: string;
  } = {}
): Promise<BackendApiResponse<T>> {
  const url = `${getBackendApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  let accessToken: string | null = null;
  if (options.requireSession !== false) {
    const tokenRes = await getVerifiedServerAccessToken({
      source: "backend-client",
      requestId: options.requestId
    });
    if (!tokenRes.accessToken) {
      return {
        ok: false,
        error: {
          code: tokenRes.failureCategory === "SUPABASE_UNCONFIGURED" ? "SUPABASE_UNCONFIGURED" : "UNAUTHENTICATED",
          message: "Please sign in again to continue."
        },
        requestId: options.requestId ?? null
      };
    }
    accessToken = tokenRes.accessToken;
  }

  let { status, json } = await executeFetch<T>(url, {
    ...options,
    accessToken
  });

  // One safe retry with forced refresh if backend reports expired/invalid token (never for config mismatch!)
  if (
    options.requireSession !== false &&
    status === 401 &&
    json.error?.code === "UNAUTHENTICATED"
  ) {
    const refreshed = await getVerifiedServerAccessToken({
      source: "backend-client-retry",
      requestId: options.requestId,
      forceRefresh: true
    });
    if (refreshed.accessToken) {
      const retry = await executeFetch<T>(url, {
        ...options,
        accessToken: refreshed.accessToken
      });
      status = retry.status;
      json = retry.json;
    }
  }

  if (!json.ok) {
    console.warn(
      `[WordWise Auth] boundary=backend-client-resp requestId=${options.requestId ?? "n/a"} ` +
        `headerPresent=${Boolean(accessToken)} httpStatus=${status} category=${json.error?.code ?? "UNKNOWN"}`
    );
  }

  return json;
}

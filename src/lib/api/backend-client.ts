import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Server-side HTTP client for calling the standalone WordWise Node.js REST API (`apps/api`).
 * Forwards the authenticated Supabase session access token securely as a Bearer header.
 * Never exposes service-role credentials or API secrets to the browser.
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
    .replace(/\/$/, "");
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
  const baseUrl = getBackendApiBaseUrl();
  const headers: Record<string, string> = {
    Accept: "application/json"
  };
  if (options.requestId) {
    headers["X-Request-Id"] = options.requestId;
  }

  if (options.requireSession !== false) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { session }
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }
    } catch {
      return {
        ok: false,
        error: { code: "SUPABASE_UNCONFIGURED", message: "Supabase session is unavailable." }
      };
    }
  }

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 15_000);
  try {
    const res = await fetch(`${baseUrl}${path.startsWith("/") ? path : `/${path}`}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      signal: controller.signal
    });
    const json = (await res.json()) as BackendApiResponse<T>;
    return json;
  } catch (err) {
    return {
      ok: false,
      error: {
        code: controller.signal.aborted ? "BACKEND_TIMEOUT" : "BACKEND_UNREACHABLE",
        message:
          err instanceof Error ? err.message : "Could not reach the WordWise backend API service."
      }
    };
  } finally {
    clearTimeout(timer);
  }
}

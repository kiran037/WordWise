import "server-only";

import type { z } from "zod";
import { callBackendApi, getBackendApiBaseUrl } from "@/lib/api/backend-client";

/**
 * Thin server-only client delegating ALL Gemini AI execution to the standalone
 * Express backend (`apps/api`), which is the single authoritative owner of
 * `GEMINI_API_KEY` (stored strictly in `apps/api/.env`).
 *
 * Next.js NEVER reads `GEMINI_API_KEY` directly or bundles any AI credentials.
 */

export type AiErrorCode =
  | "UNCONFIGURED"
  | "BACKEND_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "FEATURE_DISABLED"
  | "RATE_LIMITED"
  | "INPUT_TOO_LARGE"
  | "TIMEOUT"
  | "INVALID_OUTPUT"
  | "UNAUTHENTICATED"
  | "UNKNOWN_ERROR";

export class AiServiceError extends Error {
  constructor(
    public readonly code: AiErrorCode,
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "AiServiceError";
  }
}

export interface GeminiBackendStatus {
  state: "available" | "unconfigured" | "unavailable";
  isConfigured: boolean;
  model: string;
}

/**
 * Queries `GET ${API_BASE_URL}/api/v1/health` server-side to determine whether
 * the standalone Express backend is reachable and configured with Gemini.
 */
export async function getGeminiBackendStatus(): Promise<GeminiBackendStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/api/v1/health`, {
      cache: "no-store",
      signal: controller.signal
    });
    if (!res.ok) {
      return { state: "unavailable", isConfigured: false, model: "unavailable" };
    }
    const body = (await res.json()) as {
      ok?: boolean;
      data?: {
        dependencies?: {
          geminiConfigured?: boolean;
          geminiModel?: string;
        };
      };
    };
    const configured = Boolean(body?.data?.dependencies?.geminiConfigured);
    const model = String(body?.data?.dependencies?.geminiModel || "gemini-3.8-flash");
    return {
      state: configured ? "available" : "unconfigured",
      isConfigured: configured,
      model
    };
  } catch {
    return { state: "unavailable", isConfigured: false, model: "offline" };
  } finally {
    clearTimeout(timer);
  }
}

function mapBackendError(error?: { code?: string; message?: string }): AiServiceError {
  const code = error?.code ?? "UNKNOWN_ERROR";
  const msg = error?.message ?? "AI service is temporarily unavailable.";
  switch (code) {
    case "GEMINI_UNCONFIGURED":
      return new AiServiceError(
        "UNCONFIGURED",
        503,
        "Gemini AI is not configured on the backend API (apps/api/.env)."
      );
    case "BACKEND_UNREACHABLE":
      return new AiServiceError(
        "BACKEND_UNAVAILABLE",
        503,
        "The WordWise AI backend API is currently unreachable. Ensure `npm run dev:api` is running on port 4000."
      );
    case "BACKEND_TIMEOUT":
    case "AI_TIMEOUT":
      return new AiServiceError(
        "TIMEOUT",
        504,
        "The AI response took longer than expected. Please try again."
      );
    case "NETWORK_ERROR":
      return new AiServiceError(
        "NETWORK_ERROR",
        502,
        "A network issue interrupted the AI request. Please try again."
      );
    case "RATE_LIMITED":
    case "DAILY_LIMIT_EXCEEDED":
      return new AiServiceError("RATE_LIMITED", 429, msg);
    case "FEATURE_DISABLED":
      return new AiServiceError("FEATURE_DISABLED", 403, msg);
    case "INPUT_TOO_LARGE":
      return new AiServiceError("INPUT_TOO_LARGE", 400, msg);
    case "INVALID_AI_OUTPUT":
      return new AiServiceError("INVALID_OUTPUT", 502, msg);
    case "UNAUTHENTICATED":
      return new AiServiceError(
        "UNAUTHENTICATED",
        401,
        "Please sign in again to continue using AI features."
      );
    case "AUTH_CONFIG_MISMATCH":
      return new AiServiceError("BACKEND_UNAVAILABLE", 503, msg);
    case "AUTH_SERVICE_UNAVAILABLE":
      return new AiServiceError("BACKEND_UNAVAILABLE", 502, msg);
    default:
      return new AiServiceError("UNKNOWN_ERROR", 502, msg);
  }
}

export async function generateAiText(params: {
  userId: string;
  feature: string;
  systemInstruction: string;
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
  inputLength: number;
  requestId?: string;
}): Promise<{ text: string; model: string; inputTokens: number; outputTokens: number }> {
  const requestId = params.requestId ?? crypto.randomUUID();
  const startedAt = Date.now();
  console.info(`[WordWise Web AI] start requestId=${requestId} feature=${params.feature}`);
  const res = await callBackendApi<{
    text: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
  }>("/api/v1/ai/generate-text", {
    method: "POST",
    body: {
      feature: params.feature,
      systemInstruction: params.systemInstruction,
      contents: params.contents,
      inputLength: params.inputLength
    },
    timeoutMs: 68_000, // Always > apps/api GEMINI_TIMEOUT_MS (60s)
    requestId
  });

  if (!res.ok || !res.data?.text) {
    console.warn(
      `[WordWise Web AI] fail requestId=${requestId} feature=${params.feature} durationMs=${Date.now() - startedAt} code=${res.error?.code ?? "UNKNOWN_ERROR"}`
    );
    throw mapBackendError(res.error);
  }
  console.info(
    `[WordWise Web AI] done requestId=${requestId} feature=${params.feature} durationMs=${Date.now() - startedAt}`
  );
  return res.data;
}

export async function generateAiJson<T>(params: {
  userId: string;
  feature: string;
  prompt: string;
  schema: z.ZodType<T>;
  inputLength: number;
  requestId?: string;
  cacheKey?: string;
}): Promise<{ data: T; model: string; inputTokens: number; outputTokens: number }> {
  const requestId = params.requestId ?? crypto.randomUUID();
  const startedAt = Date.now();
  console.info(`[WordWise Web AI] start-json requestId=${requestId} feature=${params.feature}`);
  const res = await callBackendApi<{
    data: unknown;
    model: string;
    inputTokens: number;
    outputTokens: number;
  }>("/api/v1/ai/generate-json", {
    method: "POST",
    body: {
      feature: params.feature,
      prompt: params.prompt,
      inputLength: params.inputLength,
      ...(params.cacheKey ? { cacheKey: params.cacheKey } : {})
    },
    timeoutMs: 68_000, // Always > apps/api GEMINI_TIMEOUT_MS (60s)
    requestId
  });

  if (!res.ok || res.data?.data === undefined) {
    console.warn(
      `[WordWise Web AI] fail-json requestId=${requestId} feature=${params.feature} durationMs=${Date.now() - startedAt} code=${res.error?.code ?? "UNKNOWN_ERROR"}`
    );
    throw mapBackendError(res.error);
  }
  console.info(
    `[WordWise Web AI] done-json requestId=${requestId} feature=${params.feature} durationMs=${Date.now() - startedAt}`
  );

  const validated = params.schema.safeParse(res.data.data);
  if (!validated.success) {
    throw new AiServiceError(
      "INVALID_OUTPUT",
      502,
      "The AI response did not match the expected structure. Please regenerate."
    );
  }

  return {
    data: validated.data,
    model: res.data.model,
    inputTokens: res.data.inputTokens,
    outputTokens: res.data.outputTokens
  };
}

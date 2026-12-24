import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";
import { getApiEnv } from "../config/env.js";
import {
  getCached,
  normalizeCacheKey,
  setCached,
  withSingleflight
} from "./ai-cache.js";
import { buildThinkingConfig, getTaskPolicy, type AiTaskPolicy } from "./ai-router.js";
import { ApiError } from "./errors.js";
import { createUserSupabaseClient } from "./supabase.js";
import { retrieveVocabContext } from "./vocab-rag.js";

/**
 * High-performance, server-only Gemini AI Service for apps/api.
 * - Reuses a singleton @google/genai client for HTTP keep-alive.
 * - Routes each feature through ai-router.ts (gemini-3.1-flash-lite / gemini-2.5-flash).
 * - Enriches vocabulary/tutor prompts with <0.5ms in-memory RAG from the 546-word catalog.
 * - Uses L1 TTL cache + singleflight deduplication for public, non-personal JSON features.
 * - Caches ai_feature_config for 60s and runs policy checks concurrently.
 * - Streams tutor tokens natively via generateContentStream().
 * - Emits structured, secret-free observability logs correlated by requestId.
 */

let singletonClient: GoogleGenAI | null = null;
let singletonApiKey = "";

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (!singletonClient || singletonApiKey !== apiKey) {
    singletonClient = new GoogleGenAI({ apiKey });
    singletonApiKey = apiKey;
  }
  return singletonClient;
}

interface FeatureConfigRow {
  enabled: boolean;
  dailyLimit: number;
  maxChars: number;
  label: string;
}

const FEATURE_CFG_TTL_MS = 60_000;
const featureCfgCache = new Map<string, { value: FeatureConfigRow; expiresAt: number }>();

function isRateLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const status = (err as { status?: number } | null)?.status;
  return status === 429 || msg.includes("resource_exhausted") || msg.includes("quota exceeded");
}

function isFallbackEligibleError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  if (status === 404 || status === 503 || status === 429) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes("high demand") ||
    msg.includes("no longer available") ||
    msg.includes("service unavailable") ||
    isRateLimitError(err)
  );
}

function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes("econnreset") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout") ||
    msg.includes("socket hang up") ||
    msg.includes("fetch failed") ||
    msg.includes("enotfound")
  );
}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  const env = getApiEnv();
  if (env.geminiInputPricePer1M === 0 && env.geminiOutputPricePer1M === 0) return 0;
  return (
    (inputTokens / 1_000_000) * env.geminiInputPricePer1M +
    (outputTokens / 1_000_000) * env.geminiOutputPricePer1M
  );
}

function logMetrics(fields: {
  requestId?: string;
  feature: string;
  model: string;
  cache: "hit" | "miss" | "bypass";
  ragHits?: number;
  ragMs?: number;
  dbMs?: number;
  ttftMs?: number;
  totalMs: number;
  inTok?: number;
  outTok?: number;
  status: string;
  errorCode?: string;
}) {
  const line =
    `[WordWise AI] requestId=${fields.requestId ?? "n/a"} feature=${fields.feature} ` +
    `model=${fields.model} cache=${fields.cache} ragHits=${fields.ragHits ?? 0} ` +
    `ragMs=${fields.ragMs ?? 0} dbMs=${fields.dbMs ?? 0} ` +
    `ttftMs=${fields.ttftMs ?? -1} totalMs=${fields.totalMs} ` +
    `inTok=${fields.inTok ?? 0} outTok=${fields.outTok ?? 0} ` +
    `status=${fields.status}` +
    (fields.errorCode ? ` code=${fields.errorCode}` : "");
  if (fields.status === "ok" || fields.status === "cache_hit") {
    console.info(line);
  } else {
    console.warn(line);
  }
}

async function logUsage(
  accessToken: string,
  params: {
    userId: string;
    feature: string;
    model: string;
    inputTokens?: number;
    outputTokens?: number;
    status: "success" | "error" | "rate_limited" | "timeout" | "unconfigured";
    errorCode?: string;
  }
) {
  try {
    const sb = createUserSupabaseClient(accessToken);
    const inTok = params.inputTokens ?? 0;
    const outTok = params.outputTokens ?? 0;
    await sb.from("ai_usage_logs").insert({
      user_id: params.userId,
      feature: params.feature,
      model: params.model,
      input_tokens: inTok,
      output_tokens: outTok,
      estimated_cost_usd: estimateCostUsd(inTok, outTok),
      status: params.status,
      error_code: params.errorCode ?? null
    });
  } catch {
    // Usage logging never breaks caller responses
  }
}

async function enforceFeaturePolicy(
  accessToken: string,
  userId: string,
  feature: string,
  inputLength: number
): Promise<number> {
  const t0 = performance.now();
  const sb = createUserSupabaseClient(accessToken);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const cachedCfg = featureCfgCache.get(feature);
  const now = Date.now();
  const hasFreshCfg = cachedCfg && cachedCfg.expiresAt > now;

  let cfg: FeatureConfigRow;
  let usageCount = 0;

  if (hasFreshCfg) {
    cfg = cachedCfg.value;
    const { count } = await sb
      .from("ai_usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("feature", feature)
      .eq("status", "success")
      .gte("created_at", startOfDay.toISOString());
    usageCount = count ?? 0;
  } else {
    // Run config lookup and usage count in parallel to cut 1 full Supabase RTT (~180ms)
    const [cfgRes, countRes] = await Promise.all([
      sb
        .from("ai_feature_config")
        .select("enabled, daily_limit_per_user, max_input_chars, label")
        .eq("feature_key", feature)
        .maybeSingle(),
      sb
        .from("ai_usage_logs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("feature", feature)
        .eq("status", "success")
        .gte("created_at", startOfDay.toISOString())
    ]);
    const row = cfgRes.data;
    cfg = {
      enabled: row ? Boolean(row.enabled) : true,
      dailyLimit: row ? Number(row.daily_limit_per_user ?? 40) : 40,
      maxChars: row ? Number(row.max_input_chars ?? 4000) : 4000,
      label: (row?.label as string) || feature
    };
    featureCfgCache.set(feature, { value: cfg, expiresAt: now + FEATURE_CFG_TTL_MS });
    usageCount = countRes.count ?? 0;
  }

  if (!cfg.enabled) {
    throw new ApiError(403, "FEATURE_DISABLED", `${cfg.label} is currently disabled by an administrator.`);
  }
  if (inputLength > cfg.maxChars) {
    throw new ApiError(
      400,
      "INPUT_TOO_LARGE",
      `Input exceeds the maximum allowed length of ${cfg.maxChars} characters.`
    );
  }
  if (usageCount >= cfg.dailyLimit) {
    void logUsage(accessToken, {
      userId,
      feature,
      model: getTaskPolicy(feature).model,
      status: "rate_limited",
      errorCode: "DAILY_LIMIT_EXCEEDED"
    });
    throw new ApiError(
      429,
      "DAILY_LIMIT_EXCEEDED",
      `Daily limit reached for ${cfg.label} (${cfg.dailyLimit}/day). Please try again tomorrow.`
    );
  }

  return Number((performance.now() - t0).toFixed(2));
}

async function executeWithTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(
          new ApiError(
            504,
            "AI_TIMEOUT",
            "The AI response took longer than expected. Please try again."
          )
        );
      }, timeoutMs);
    });
    return await Promise.race([fn(controller.signal), timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapProviderError(err: unknown, accessToken: string, userId: string, feature: string, model: string): never {
  if (err instanceof ApiError) {
    if (err.code === "AI_TIMEOUT") {
      void logUsage(accessToken, { userId, feature, model, status: "timeout", errorCode: "AI_TIMEOUT" });
    }
    throw err;
  }
  if (isRateLimitError(err)) {
    void logUsage(accessToken, { userId, feature, model, status: "rate_limited", errorCode: "PROVIDER_RATE_LIMIT" });
    throw new ApiError(429, "RATE_LIMITED", "Gemini AI rate limit reached. Please wait a moment and try again.");
  }
  if (isNetworkError(err)) {
    void logUsage(accessToken, { userId, feature, model, status: "error", errorCode: "NETWORK_ERROR" });
    throw new ApiError(502, "NETWORK_ERROR", "Could not reach Gemini AI due to a network error. Please try again.");
  }
  void logUsage(accessToken, { userId, feature, model, status: "error", errorCode: "GEMINI_API_ERROR" });
  throw new ApiError(502, "GEMINI_API_ERROR", "Gemini AI is temporarily unavailable.");
}

async function callWithFallback<T>(
  policy: AiTaskPolicy,
  exec: (model: string, signal: AbortSignal) => Promise<T>
): Promise<{ result: T; model: string }> {
  try {
    const result = await executeWithTimeout((signal) => exec(policy.model, signal), policy.timeoutMs);
    return { result, model: policy.model };
  } catch (err) {
    if (
      policy.fallbackModel &&
      policy.fallbackModel !== policy.model &&
      !(err instanceof ApiError) &&
      isFallbackEligibleError(err)
    ) {
      const result = await executeWithTimeout(
        (signal) => exec(policy.fallbackModel!, signal),
        policy.timeoutMs
      );
      return { result, model: policy.fallbackModel };
    }
    throw err;
  }
}

function lastUserText(
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>
): string {
  for (let i = contents.length - 1; i >= 0; i--) {
    const item = contents[i];
    if (item?.role === "user") {
      return item.parts.map((p) => p.text).join(" ");
    }
  }
  return "";
}

export async function generateAiText(params: {
  accessToken: string;
  userId: string;
  feature: string;
  systemInstruction: string;
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
  inputLength: number;
  requestId?: string;
}) {
  const env = getApiEnv();
  const policy = getTaskPolicy(params.feature);
  const startedAt = Date.now();

  if (!env.isGeminiConfigured) {
    void logUsage(params.accessToken, {
      userId: params.userId,
      feature: params.feature,
      model: policy.model,
      status: "unconfigured",
      errorCode: "MISSING_GEMINI_API_KEY"
    });
    throw new ApiError(503, "GEMINI_UNCONFIGURED", "Gemini AI is not configured yet. Add GEMINI_API_KEY to apps/api/.env.");
  }

  const [dbMs, rag] = await Promise.all([
    enforceFeaturePolicy(params.accessToken, params.userId, params.feature, params.inputLength),
    policy.enableRag
      ? retrieveVocabContext(lastUserText(params.contents), 3)
      : Promise.resolve({ entries: [], contextText: "", durationMs: 0 })
  ]);

  const systemInstruction = rag.contextText
    ? `${params.systemInstruction}\n\n${rag.contextText}`
    : params.systemInstruction;

  const ai = getGeminiClient(env.geminiApiKey);
  try {
    const { result: response, model } = await callWithFallback(policy, (modelName, signal) =>
      ai.models.generateContent({
        model: modelName,
        contents: params.contents,
        config: {
          systemInstruction,
          temperature: policy.temperature,
          maxOutputTokens: policy.maxOutputTokens,
          ...buildThinkingConfig(modelName, policy.thinkingBudget),
          abortSignal: signal
        }
      })
    );

    const text = response.text?.trim() ?? "";
    if (!text) {
      throw new ApiError(502, "INVALID_AI_OUTPUT", "Gemini returned an empty response.");
    }
    const inputTokens = Number(response.usageMetadata?.promptTokenCount ?? 0);
    const outputTokens = Number(response.usageMetadata?.candidatesTokenCount ?? 0);
    void logUsage(params.accessToken, {
      userId: params.userId,
      feature: params.feature,
      model,
      inputTokens,
      outputTokens,
      status: "success"
    });
    logMetrics({
      requestId: params.requestId,
      feature: params.feature,
      model,
      cache: "bypass",
      ragHits: rag.entries.length,
      ragMs: rag.durationMs,
      dbMs,
      totalMs: Date.now() - startedAt,
      inTok: inputTokens,
      outTok: outputTokens,
      status: "ok"
    });
    return { text, model, inputTokens, outputTokens };
  } catch (err) {
    logMetrics({
      requestId: params.requestId,
      feature: params.feature,
      model: policy.model,
      cache: "bypass",
      ragHits: rag.entries.length,
      ragMs: rag.durationMs,
      dbMs,
      totalMs: Date.now() - startedAt,
      status: "error",
      errorCode: err instanceof ApiError ? err.code : isRateLimitError(err) ? "RATE_LIMITED" : "GEMINI_API_ERROR"
    });
    return mapProviderError(err, params.accessToken, params.userId, params.feature, policy.model);
  }
}

export type AiStreamChunk =
  | { type: "meta"; model: string; ragHits: number; ragMs: number; dbMs: number }
  | { type: "delta"; text: string }
  | {
      type: "done";
      text: string;
      model: string;
      ttftMs: number;
      totalMs: number;
      inputTokens: number;
      outputTokens: number;
    };

/**
 * Genuine token-by-token Gemini streaming generator using `generateContentStream()`.
 * Respects `externalSignal` so closing the browser/SSE connection cancels Gemini immediately.
 */
export async function* streamAiText(params: {
  accessToken: string;
  userId: string;
  feature: string;
  systemInstruction: string;
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
  inputLength: number;
  requestId?: string;
  externalSignal?: AbortSignal;
}): AsyncGenerator<AiStreamChunk> {
  const env = getApiEnv();
  const policy = getTaskPolicy(params.feature);
  const startedAt = Date.now();

  if (!env.isGeminiConfigured) {
    void logUsage(params.accessToken, {
      userId: params.userId,
      feature: params.feature,
      model: policy.model,
      status: "unconfigured",
      errorCode: "MISSING_GEMINI_API_KEY"
    });
    throw new ApiError(503, "GEMINI_UNCONFIGURED", "Gemini AI is not configured on the backend API.");
  }

  const [dbMs, rag] = await Promise.all([
    enforceFeaturePolicy(params.accessToken, params.userId, params.feature, params.inputLength),
    policy.enableRag
      ? retrieveVocabContext(lastUserText(params.contents), 3)
      : Promise.resolve({ entries: [], contextText: "", durationMs: 0 })
  ]);

  const systemInstruction = rag.contextText
    ? `${params.systemInstruction}\n\n${rag.contextText}`
    : params.systemInstruction;

  const ai = getGeminiClient(env.geminiApiKey);
  const combinedController = new AbortController();
  const timeoutTimer = setTimeout(() => combinedController.abort(), policy.timeoutMs);
  const onExternalAbort = () => combinedController.abort();
  params.externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

  let activeModel = policy.model;
  let ttftMs = -1;
  let fullText = "";
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    let stream;
    try {
      stream = await ai.models.generateContentStream({
        model: activeModel,
        contents: params.contents,
        config: {
          systemInstruction,
          temperature: policy.temperature,
          maxOutputTokens: policy.maxOutputTokens,
          ...buildThinkingConfig(activeModel, policy.thinkingBudget),
          abortSignal: combinedController.signal
        }
      });
    } catch (firstErr) {
      if (
        policy.fallbackModel &&
        policy.fallbackModel !== activeModel &&
        !combinedController.signal.aborted &&
        isFallbackEligibleError(firstErr)
      ) {
        activeModel = policy.fallbackModel;
        stream = await ai.models.generateContentStream({
          model: activeModel,
          contents: params.contents,
          config: {
            systemInstruction,
            temperature: policy.temperature,
            maxOutputTokens: policy.maxOutputTokens,
            ...buildThinkingConfig(activeModel, policy.thinkingBudget),
            abortSignal: combinedController.signal
          }
        });
      } else {
        throw firstErr;
      }
    }

    yield { type: "meta", model: activeModel, ragHits: rag.entries.length, ragMs: rag.durationMs, dbMs };

    for await (const chunk of stream) {
      if (params.externalSignal?.aborted) {
        logMetrics({
          requestId: params.requestId,
          feature: params.feature,
          model: activeModel,
          cache: "bypass",
          ragHits: rag.entries.length,
          ragMs: rag.durationMs,
          dbMs,
          ttftMs,
          totalMs: Date.now() - startedAt,
          status: "cancelled"
        });
        return;
      }
      const piece = chunk.text ?? "";
      if (piece) {
        if (ttftMs === -1) ttftMs = Date.now() - startedAt;
        fullText += piece;
        yield { type: "delta", text: piece };
      }
      if (chunk.usageMetadata) {
        inputTokens = Number(chunk.usageMetadata.promptTokenCount ?? inputTokens);
        outputTokens = Number(chunk.usageMetadata.candidatesTokenCount ?? outputTokens);
      }
    }

    if (!fullText.trim()) {
      throw new ApiError(502, "INVALID_AI_OUTPUT", "Gemini returned an empty stream.");
    }

    const totalMs = Date.now() - startedAt;
    void logUsage(params.accessToken, {
      userId: params.userId,
      feature: params.feature,
      model: activeModel,
      inputTokens,
      outputTokens,
      status: "success"
    });
    logMetrics({
      requestId: params.requestId,
      feature: params.feature,
      model: activeModel,
      cache: "bypass",
      ragHits: rag.entries.length,
      ragMs: rag.durationMs,
      dbMs,
      ttftMs,
      totalMs,
      inTok: inputTokens,
      outTok: outputTokens,
      status: "ok"
    });

    yield {
      type: "done",
      text: fullText.trim(),
      model: activeModel,
      ttftMs,
      totalMs,
      inputTokens,
      outputTokens
    };
  } catch (err) {
    if (params.externalSignal?.aborted) {
      return;
    }
    if (combinedController.signal.aborted) {
      void logUsage(params.accessToken, {
        userId: params.userId,
        feature: params.feature,
        model: activeModel,
        status: "timeout",
        errorCode: "AI_TIMEOUT"
      });
      logMetrics({
        requestId: params.requestId,
        feature: params.feature,
        model: activeModel,
        cache: "bypass",
        ragHits: rag.entries.length,
        ragMs: rag.durationMs,
        dbMs,
        ttftMs,
        totalMs: Date.now() - startedAt,
        status: "timeout",
        errorCode: "AI_TIMEOUT"
      });
      throw new ApiError(504, "AI_TIMEOUT", "The AI response took longer than expected. Please try again.");
    }
    logMetrics({
      requestId: params.requestId,
      feature: params.feature,
      model: activeModel,
      cache: "bypass",
      ragHits: rag.entries.length,
      ragMs: rag.durationMs,
      dbMs,
      ttftMs,
      totalMs: Date.now() - startedAt,
      status: "error",
      errorCode: err instanceof ApiError ? err.code : isRateLimitError(err) ? "RATE_LIMITED" : "GEMINI_API_ERROR"
    });
    mapProviderError(err, params.accessToken, params.userId, params.feature, activeModel);
  } finally {
    clearTimeout(timeoutTimer);
    params.externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function generateAiRawJson(params: {
  accessToken: string;
  userId: string;
  feature: string;
  prompt: string;
  inputLength: number;
  requestId?: string;
  cacheKey?: string;
}): Promise<{ data: unknown; model: string; inputTokens: number; outputTokens: number; cached?: boolean }> {
  const env = getApiEnv();
  const policy = getTaskPolicy(params.feature);
  const startedAt = Date.now();

  if (!env.isGeminiConfigured) {
    void logUsage(params.accessToken, {
      userId: params.userId,
      feature: params.feature,
      model: policy.model,
      status: "unconfigured",
      errorCode: "MISSING_GEMINI_API_KEY"
    });
    throw new ApiError(503, "GEMINI_UNCONFIGURED", "Gemini AI is not configured on the backend API (apps/api/.env).");
  }

  // Safe L1 cache ONLY for public, non-personal features with an explicit cache key
  const fullCacheKey =
    policy.cacheable && params.cacheKey
      ? normalizeCacheKey([params.feature, policy.promptVersion, policy.model, params.cacheKey])
      : null;

  if (fullCacheKey) {
    const hit = getCached<{ data: unknown; model: string; inputTokens: number; outputTokens: number }>(fullCacheKey);
    if (hit) {
      logMetrics({
        requestId: params.requestId,
        feature: params.feature,
        model: hit.model,
        cache: "hit",
        totalMs: Date.now() - startedAt,
        status: "cache_hit"
      });
      return { ...hit, cached: true };
    }
  }

  const run = async () => {
    const [dbMs, rag] = await Promise.all([
      enforceFeaturePolicy(params.accessToken, params.userId, params.feature, params.inputLength),
      policy.enableRag
        ? retrieveVocabContext(params.prompt.slice(0, 200), 3)
        : Promise.resolve({ entries: [], contextText: "", durationMs: 0 })
    ]);
    const finalPrompt = rag.contextText ? `${params.prompt}\n\n${rag.contextText}` : params.prompt;
    const ai = getGeminiClient(env.geminiApiKey);
    try {
      const { result: response, model } = await callWithFallback(policy, (modelName, signal) =>
        ai.models.generateContent({
          model: modelName,
          contents: finalPrompt,
          config: {
            responseMimeType: "application/json",
            temperature: policy.temperature,
            maxOutputTokens: policy.maxOutputTokens,
            ...buildThinkingConfig(modelName, policy.thinkingBudget),
            abortSignal: signal
          }
        })
      );

      const raw = response.text ?? "";
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripJsonFences(raw));
      } catch {
        throw new ApiError(502, "INVALID_AI_OUTPUT", "AI response was not valid JSON.");
      }

      const inputTokens = Number(response.usageMetadata?.promptTokenCount ?? 0);
      const outputTokens = Number(response.usageMetadata?.candidatesTokenCount ?? 0);
      const payload = { data: parsedJson, model, inputTokens, outputTokens };

      if (fullCacheKey) {
        setCached(fullCacheKey, payload, policy.cacheTtlMs);
      }

      void logUsage(params.accessToken, {
        userId: params.userId,
        feature: params.feature,
        model,
        inputTokens,
        outputTokens,
        status: "success"
      });
      logMetrics({
        requestId: params.requestId,
        feature: params.feature,
        model,
        cache: fullCacheKey ? "miss" : "bypass",
        ragHits: rag.entries.length,
        ragMs: rag.durationMs,
        dbMs,
        totalMs: Date.now() - startedAt,
        inTok: inputTokens,
        outTok: outputTokens,
        status: "ok"
      });
      return { ...payload, cached: false };
    } catch (err) {
      logMetrics({
        requestId: params.requestId,
        feature: params.feature,
        model: policy.model,
        cache: fullCacheKey ? "miss" : "bypass",
        ragHits: rag.entries.length,
        ragMs: rag.durationMs,
        dbMs,
        totalMs: Date.now() - startedAt,
        status: "error",
        errorCode: err instanceof ApiError ? err.code : isRateLimitError(err) ? "RATE_LIMITED" : "GEMINI_API_ERROR"
      });
      return mapProviderError(err, params.accessToken, params.userId, params.feature, policy.model);
    }
  };

  return fullCacheKey ? withSingleflight(fullCacheKey, run) : run();
}

export async function generateAiJson<T>(params: {
  accessToken: string;
  userId: string;
  feature: string;
  prompt: string;
  schema: z.ZodType<T>;
  inputLength: number;
  requestId?: string;
  cacheKey?: string;
}): Promise<{ data: T; model: string; inputTokens: number; outputTokens: number; cached?: boolean }> {
  const out = await generateAiRawJson(params);
  const validated = params.schema.safeParse(out.data);
  if (!validated.success) {
    throw new ApiError(502, "INVALID_AI_OUTPUT", "AI response did not match the expected schema.");
  }
  return {
    data: validated.data,
    model: out.model,
    inputTokens: out.inputTokens,
    outputTokens: out.outputTokens,
    cached: out.cached
  };
}

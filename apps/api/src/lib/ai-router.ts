import { getApiEnv } from "../config/env.js";

/**
 * Centralized task-specific Gemini model router.
 *
 * Model choices are grounded in live WordWise streaming benchmarks:
 * - gemini-3.1-flash-lite: ~1.3s TTFT, ~1.4-2.1s total, 0 thinking tokens, clean Markdown
 * - gemini-2.5-flash (thinkingBudget: 0): ~2.1s JSON quiz, ~4.9s text
 * - gemini-3.8-flash (legacy default): ~53.5s / >35s abort even with thinkingBudget: 0
 * - gemini-2.5-flash-lite: deprecated (404)
 */

export interface AiTaskPolicy {
  model: string;
  fallbackModel?: string;
  temperature: number;
  maxOutputTokens: number;
  /** Only set for models verified to accept thinkingConfig.thinkingBudget. */
  thinkingBudget?: number;
  timeoutMs: number;
  enableRag: boolean;
  cacheable: boolean;
  cacheTtlMs: number;
  promptVersion: string;
}

const DEFAULT_FAST_MODEL = "gemini-3.1-flash-lite";
const DEFAULT_STRUCTURED_MODEL = "gemini-2.5-flash";

/** Models verified to support `thinkingConfig: { thinkingBudget: 0 }` without HTTP 400. */
const MODELS_SUPPORTING_THINKING_BUDGET_ZERO = new Set([
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash"
]);

export function supportsThinkingBudgetZero(model: string): boolean {
  return MODELS_SUPPORTING_THINKING_BUDGET_ZERO.has(model.trim());
}

export function getTaskPolicy(feature: string): AiTaskPolicy {
  const env = getApiEnv();
  const fastModel = (process.env.GEMINI_MODEL_FAST || DEFAULT_FAST_MODEL).trim();
  const structuredModel = (process.env.GEMINI_MODEL_STRUCTURED || DEFAULT_STRUCTURED_MODEL).trim();
  const tutorModel = (process.env.GEMINI_MODEL_TUTOR || fastModel).trim();
  // Respect explicit GEMINI_TIMEOUT_MS as the upper bound for complex/fallback calls.
  const baseTimeout = env.geminiTimeoutMs;

  switch (feature) {
    case "tutor":
    case "conversation":
      return {
        model: tutorModel,
        fallbackModel: structuredModel,
        temperature: 0.55,
        maxOutputTokens: 1400,
        thinkingBudget: supportsThinkingBudgetZero(tutorModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 30_000),
        enableRag: true,
        cacheable: false,
        cacheTtlMs: 0,
        promptVersion: "v2"
      };

    case "explainer":
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.35,
        maxOutputTokens: 2048,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 25_000),
        enableRag: true,
        cacheable: true,
        cacheTtlMs: 6 * 60 * 60 * 1000, // 6 hours
        promptVersion: "v2"
      };

    case "comparison":
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.35,
        maxOutputTokens: 2048,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 25_000),
        enableRag: true,
        cacheable: true,
        cacheTtlMs: 6 * 60 * 60 * 1000,
        promptVersion: "v2"
      };

    case "sentence_builder":
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.45,
        maxOutputTokens: 1600,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 25_000),
        enableRag: true,
        cacheable: true,
        cacheTtlMs: 2 * 60 * 60 * 1000,
        promptVersion: "v2"
      };

    case "smart_quiz":
      return {
        model: structuredModel,
        fallbackModel: fastModel,
        temperature: 0.3,
        maxOutputTokens: 3200,
        thinkingBudget: supportsThinkingBudgetZero(structuredModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 35_000),
        enableRag: false,
        cacheable: false,
        cacheTtlMs: 0,
        promptVersion: "v2"
      };

    case "writing":
    case "daily_plan":
    case "insights":
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.35,
        maxOutputTokens: 2400,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 30_000),
        enableRag: false,
        cacheable: false,
        cacheTtlMs: 0,
        promptVersion: "v2"
      };

    case "discovery":
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.5,
        maxOutputTokens: 2048,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 25_000),
        enableRag: false,
        cacheable: true,
        cacheTtlMs: 60 * 60 * 1000,
        promptVersion: "v2"
      };

    default:
      return {
        model: fastModel,
        fallbackModel: structuredModel,
        temperature: 0.5,
        maxOutputTokens: 1800,
        thinkingBudget: supportsThinkingBudgetZero(fastModel) ? 0 : undefined,
        timeoutMs: Math.min(baseTimeout, 30_000),
        enableRag: false,
        cacheable: false,
        cacheTtlMs: 0,
        promptVersion: "v2"
      };
  }
}

export function buildThinkingConfig(
  model: string,
  budget?: number
): { thinkingConfig: { thinkingBudget: number } } | Record<string, never> {
  if (budget === 0 && supportsThinkingBudgetZero(model)) {
    return { thinkingConfig: { thinkingBudget: 0 } };
  }
  return {};
}

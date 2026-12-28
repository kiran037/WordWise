import { Router } from "express";
import { getApiEnv } from "../config/env.js";
import { getAiCacheStats } from "../lib/ai-cache.js";
import { getTaskPolicy } from "../lib/ai-router.js";
import { sendOk } from "../lib/errors.js";
import { getRedisStats } from "../lib/redis-cache.js";

export const healthRouter = Router();

/**
 * GET /api/v1/health
 * Safe liveness & readiness probe — NEVER exposes credentials, keys, or URLs.
 */
healthRouter.get("/", (_req, res) => {
  const env = getApiEnv();
  const aiCache = getAiCacheStats();
  const redis = getRedisStats();
  return sendOk(res, {
    service: "wordwise-api",
    version: "2.0.0-alpha.1",
    status: "ok",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    dependencies: {
      supabaseConfigured: env.isSupabaseConfigured,
      supabaseAdminConfigured: env.isAdminConfigured,
      drizzleConfigured: env.isDatabaseConfigured,
      geminiConfigured: env.isGeminiConfigured,
      geminiModel: getTaskPolicy("tutor").model,
      geminiStructuredModel: getTaskPolicy("smart_quiz").model,
      aiCacheEntries: aiCache.entries,
      redisConfigured: redis.configured,
      redisHitRatePct: redis.hitRatePct
    }
  });
});

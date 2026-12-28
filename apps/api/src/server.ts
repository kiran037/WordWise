import { createApp } from "./app.js";
import { getApiEnv, validateApiEnvAtStartup } from "./config/env.js";
import { closeDb } from "./db/client.js";
import { warmVocabRagCache } from "./lib/vocab-rag.js";

const env = getApiEnv();
validateApiEnvAtStartup(env);
const app = createApp();

const server = app.listen(env.port, () => {
  if (env.isAdminConfigured) {
    warmVocabRagCache();
  }
  console.log(
    `[WordWise API] Listening on ${env.apiBaseUrl} ` +
      `(model=${env.geminiModel}, ` +
      `supabase=${env.isSupabaseConfigured ? "configured" : "missing"}, ` +
      `adminKey=${env.isAdminConfigured ? "configured" : "missing"}, ` +
      `drizzle=${env.isDatabaseConfigured ? "configured" : "missing"}, ` +
      `gemini=${env.isGeminiConfigured ? "configured" : "missing"})`
  );
});

// Reuse persistent HTTP connections behind Render/reverse proxies cleanly
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

function shutdown(signal: string) {
  console.log(`[WordWise API] Received ${signal}, shutting down cleanly...`);
  server.close(() => {
    void closeDb().finally(() => process.exit(0));
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

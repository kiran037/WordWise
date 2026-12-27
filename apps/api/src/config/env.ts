import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load standalone backend env (`apps/api/.env`) as the authoritative source of truth.
// Does not overwrite variables already supplied by the host environment.
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export interface ApiEnv {
  nodeEnv: string;
  port: number;
  apiBaseUrl: string;
  corsAllowedOrigins: string[];
  databaseUrl: string;
  isDatabaseConfigured: boolean;
  supabaseUrl: string;
  supabasePublishableKey: string;
  supabaseSecretKey: string;
  bootstrapSuperAdminEmail: string;
  isSupabaseConfigured: boolean;
  isAdminConfigured: boolean;
  geminiApiKey: string;
  geminiModel: string;
  geminiTimeoutMs: number;
  geminiInputPricePer1M: number;
  geminiOutputPricePer1M: number;
  isGeminiConfigured: boolean;
  missingVariables: string[];
}

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const upper = value.toUpperCase();
  return (
    upper.includes("[PASSWORD]") ||
    upper.includes("YOUR_PROJECT_REF") ||
    upper.includes("YOUR_KEY") ||
    upper.includes("YOUR_SUPABASE") ||
    upper.includes("YOUR_GEMINI") ||
    upper.includes("YOUR_ADMIN_EMAIL") ||
    upper.includes("REPLACE_ME")
  );
}

function cleanEnv(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function getApiEnv(): ApiEnv {
  const databaseUrl = cleanEnv(process.env.DATABASE_URL);
  const isDatabaseConfigured =
    (databaseUrl.startsWith("postgres://") || databaseUrl.startsWith("postgresql://")) &&
    !isPlaceholder(databaseUrl);

  const supabaseUrl = cleanEnv(process.env.SUPABASE_URL).replace(/\/+$/, "");
  const supabasePublishableKey = cleanEnv(process.env.SUPABASE_PUBLISHABLE_KEY);
  const supabaseSecretKey = cleanEnv(process.env.SUPABASE_SECRET_KEY);
  const bootstrapSuperAdminEmail = cleanEnv(process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL);

  const geminiApiKey = cleanEnv(process.env.GEMINI_API_KEY);
  const geminiModel = cleanEnv(process.env.GEMINI_MODEL) || "gemini-3.8-flash";
  const geminiTimeoutMs = Math.max(10000, Number(process.env.GEMINI_TIMEOUT_MS ?? 60000) || 60000);
  const geminiInputPricePer1M = Math.max(0, Number(process.env.GEMINI_INPUT_PRICE_PER_1M ?? 0) || 0);
  const geminiOutputPricePer1M = Math.max(0, Number(process.env.GEMINI_OUTPUT_PRICE_PER_1M ?? 0) || 0);

  const port = Math.max(1024, Number(process.env.API_PORT || process.env.PORT || 4000) || 4000);
  const apiBaseUrl = (process.env.API_BASE_URL || `http://localhost:${port}`).trim().replace(/\/$/, "");
  const corsRaw = (process.env.CORS_ALLOWED_ORIGINS || "http://localhost:3000").trim();
  const corsAllowedOrigins = corsRaw
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);

  const isSupabaseConfigured =
    supabaseUrl.startsWith("https://") &&
    !isPlaceholder(supabaseUrl) &&
    supabasePublishableKey.length > 20 &&
    !isPlaceholder(supabasePublishableKey);

  const isAdminConfigured =
    isSupabaseConfigured &&
    supabaseSecretKey.length > 20 &&
    !isPlaceholder(supabaseSecretKey);

  const isGeminiConfigured = geminiApiKey.length > 10 && !isPlaceholder(geminiApiKey);

  const missingVariables: string[] = [];
  if (!supabaseUrl || isPlaceholder(supabaseUrl) || !supabaseUrl.startsWith("https://")) {
    missingVariables.push("SUPABASE_URL");
  }
  if (!supabasePublishableKey || isPlaceholder(supabasePublishableKey)) {
    missingVariables.push("SUPABASE_PUBLISHABLE_KEY");
  }
  if (!supabaseSecretKey || isPlaceholder(supabaseSecretKey)) {
    missingVariables.push("SUPABASE_SECRET_KEY");
  }
  if (!geminiApiKey || isPlaceholder(geminiApiKey)) {
    missingVariables.push("GEMINI_API_KEY");
  }

  return {
    nodeEnv: process.env.NODE_ENV || "development",
    port,
    apiBaseUrl,
    corsAllowedOrigins,
    databaseUrl,
    isDatabaseConfigured,
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    bootstrapSuperAdminEmail,
    isSupabaseConfigured,
    isAdminConfigured,
    geminiApiKey,
    geminiModel,
    geminiTimeoutMs,
    geminiInputPricePer1M,
    geminiOutputPricePer1M,
    isGeminiConfigured,
    missingVariables
  };
}

/**
 * Logs safe startup diagnostics (never prints secret values).
 * When STRICT_ENV_CHECK=true, exits cleanly if required credentials are missing.
 */
export function validateApiEnvAtStartup(env: ApiEnv): void {
  if (env.missingVariables.length === 0) return;

  console.warn(
    `[WordWise API] Missing or placeholder environment variables in apps/api/.env:\n` +
      env.missingVariables.map((name) => `  - ${name}`).join("\n") +
      `\n  Health endpoint (/api/v1/health) will remain available, while dependent routes will return 503 until configured.`
  );

  if (process.env.STRICT_ENV_CHECK === "true") {
    console.error("[WordWise API] STRICT_ENV_CHECK=true — aborting startup.");
    process.exit(1);
  }
}

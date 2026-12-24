/**
 * Safe connectivity diagnostic for WordWise (NEVER prints secret values).
 * Checks:
 *  - Root `.env.local` vs `apps/api/.env` alignment (host match, key presence)
 *  - Supabase Publishable Key reachability
 *  - Supabase Secret Key admin auth & storage reachability
 *  - Remote table existence check across all 30 expected tables
 *  - Gemini API key validity & model availability via official @google/genai SDK
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";

function parseEnv(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  for (const raw of fs.readFileSync(filePath, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
  }
  return out;
}

const ROOT = process.cwd();
const webEnv = parseEnv(path.join(ROOT, ".env.local"));
const apiEnv = parseEnv(path.join(ROOT, "apps/api/.env"));

const EXPECTED_TABLES = [
  "profiles", "roles", "permissions", "role_permissions", "user_roles",
  "vocabulary_categories", "vocabulary_words", "user_progress", "bookmarks",
  "quiz_attempts", "quiz_questions", "user_settings", "user_activity",
  "feedback", "admin_audit_logs", "word_of_the_day", "platform_settings",
  "ai_conversations", "ai_messages", "ai_user_preferences", "ai_generated_content",
  "ai_usage_logs", "ai_feature_config", "ai_prompt_versions",
  "ai_learning_recommendations", "word_review_schedules", "word_review_history",
  "daily_learning_plans", "daily_learning_tasks", "quiz_seed_questions"
];

async function main() {
  console.log("=== 1. ENV ALIGNMENT ===");
  const sameUrl = Boolean(webEnv.NEXT_PUBLIC_SUPABASE_URL && webEnv.NEXT_PUBLIC_SUPABASE_URL === apiEnv.SUPABASE_URL);
  const samePub = Boolean(
    webEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
    webEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY === apiEnv.SUPABASE_PUBLISHABLE_KEY
  );
  let urlHost = "INVALID";
  try {
    urlHost = new URL(apiEnv.SUPABASE_URL).hostname;
  } catch {
    // keep INVALID
  }
  console.log(`  Supabase host: ${urlHost}`);
  console.log(`  Frontend/Backend URL match: ${sameUrl}`);
  console.log(`  Frontend/Backend Publishable Key match: ${samePub}`);

  console.log("\n=== 2. SUPABASE CONNECTIVITY ===");
  const pubClient = createClient(apiEnv.SUPABASE_URL, apiEnv.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const secretClient = createClient(apiEnv.SUPABASE_URL, apiEnv.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // Check Auth health endpoint with Publishable key
  try {
    const authRes = await fetch(`${apiEnv.SUPABASE_URL.replace(/\/$/, "")}/auth/v1/settings`, {
      headers: { apikey: apiEnv.SUPABASE_PUBLISHABLE_KEY }
    });
    const authJson = authRes.ok ? await authRes.json() : null;
    console.log(`  Publishable Key /auth/v1/settings: HTTP ${authRes.status}`, authJson ? {
      external_email_enabled: authJson.external?.email,
      external_google_enabled: authJson.external?.google,
      disable_signup: authJson.disable_signup
    } : "ERROR");
  } catch (e) {
    console.log("  Publishable Key check FAILED:", e.message);
  }

  // Check Secret Key Admin Auth
  try {
    const { data, error } = await secretClient.auth.admin.listUsers({ perPage: 10 });
    if (error) console.log("  Secret Key auth.admin.listUsers FAILED:", error.message);
    else console.log(`  Secret Key auth.admin.listUsers: OK (existing auth users count=${data.users.length})`);
  } catch (e) {
    console.log("  Secret Key auth.admin.listUsers THREW:", e.message);
  }

  // Check Storage buckets
  try {
    const { data: buckets, error } = await secretClient.storage.listBuckets();
    if (error) console.log("  Storage listBuckets FAILED:", error.message);
    else console.log("  Storage buckets:", buckets.map((b) => ({ name: b.name, public: b.public, sizeLimit: b.file_size_limit })));
  } catch (e) {
    console.log("  Storage check THREW:", e.message);
  }

  // Check OpenAPI table list from PostgREST (safe, non-destructive!)
  console.log("\n=== 3. REMOTE SCHEMA INSPECTION ===");
  try {
    const specRes = await fetch(`${apiEnv.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/`, {
      headers: {
        apikey: apiEnv.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${apiEnv.SUPABASE_SECRET_KEY}`
      }
    });
    console.log(`  PostgREST OpenAPI spec: HTTP ${specRes.status}`);
    if (specRes.ok) {
      const spec = await specRes.json();
      const remoteTables = Object.keys(spec.definitions || {}).sort();
      const present = EXPECTED_TABLES.filter((t) => remoteTables.includes(t));
      const missing = EXPECTED_TABLES.filter((t) => !remoteTables.includes(t));
      console.log(`  Expected tables present: ${present.length}/${EXPECTED_TABLES.length}`);
      console.log(`  All remote public tables (${remoteTables.length}):`, remoteTables.join(", ") || "(none)");
      if (missing.length) console.log(`  Missing tables (${missing.length}):`, missing.join(", "));
    }
  } catch (e) {
    console.log("  PostgREST inspection FAILED:", e.message);
  }

  // Quick row counts for tables that exist
  for (const tbl of ["roles", "permissions", "vocabulary_categories", "vocabulary_words", "quiz_seed_questions", "profiles", "platform_settings", "ai_feature_config"]) {
    const { count, error } = await secretClient.from(tbl).select("*", { count: "exact", head: true });
    if (!error) console.log(`  Row count [${tbl}]: ${count}`);
  }

  // Verify publishable key cannot bypass RLS on profiles
  const { data: pubProf, error: pubProfErr } = await pubClient.from("profiles").select("id").limit(1);
  console.log(`  Anon/Publishable RLS check on profiles: rows=${pubProf?.length ?? 0}${pubProfErr ? ` err=${pubProfErr.message}` : ""}`);

  console.log("\n=== 4. GEMINI AI CONNECTIVITY ===");
  const model = apiEnv.GEMINI_MODEL || "gemini-3.8-flash";
  console.log(`  Configured model: ${model}`);
  try {
    const ai = new GoogleGenAI({ apiKey: apiEnv.GEMINI_API_KEY });
    const start = Date.now();
    const res = await ai.models.generateContent({
      model,
      contents: 'Reply with strictly the single word: OK'
    });
    console.log(`  generateContent(${model}): OK in ${Date.now() - start}ms, reply=${JSON.stringify((res.text || "").trim().slice(0, 40))}, tokens=${JSON.stringify(res.usageMetadata ?? {})}`);
  } catch (e) {
    console.log(`  generateContent(${model}) FAILED:`, e?.status ?? "", e?.message?.slice(0, 300) ?? String(e));
    // Try listing available models to discover valid identifiers
    try {
      const ai = new GoogleGenAI({ apiKey: apiEnv.GEMINI_API_KEY });
      const pager = await ai.models.list();
      const names = [];
      for await (const m of pager) {
        if (m.name) names.push(m.name);
        if (names.length >= 25) break;
      }
      console.log("  Sample available models:", names.join(", "));
    } catch (listErr) {
      console.log("  models.list() FAILED:", listErr?.status ?? "", listErr?.message?.slice(0, 200) ?? String(listErr));
    }
  }
}

main().catch((err) => {
  console.error("Diagnostic fatal error:", err.message);
  process.exit(1);
});

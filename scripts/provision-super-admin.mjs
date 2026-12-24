/**
 * One-time trusted CLI script to provision the initial Super Admin account.
 *
 * Security rules:
 * - Reads SUPABASE_URL, SUPABASE_SECRET_KEY, and BOOTSTRAP_SUPER_ADMIN_EMAIL
 *   strictly from environment variables / `apps/api/.env` (never hardcoded, never committed).
 * - Requires the target user to ALREADY exist in Supabase Auth (email verified).
 * - Never run this script from browser/client code.
 *
 * Usage:
 *   node scripts/provision-super-admin.mjs
 *   (or override via env vars: SUPABASE_URL=... SUPABASE_SECRET_KEY=... BOOTSTRAP_SUPER_ADMIN_EMAIL=you@example.com node scripts/provision-super-admin.mjs)
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const k = line.slice(0, eq).trim();
    const v = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvFile(path.join(process.cwd(), "apps", "api", ".env"));

const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
const email = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim().toLowerCase();

if (
  !url ||
  !secretKey ||
  !email ||
  url.includes("YOUR_PROJECT_REF") ||
  secretKey.includes("YOUR_KEY") ||
  email.includes("YOUR_ADMIN_EMAIL")
) {
  console.error(
    "Missing required environment variables in apps/api/.env: SUPABASE_URL, SUPABASE_SECRET_KEY, BOOTSTRAP_SUPER_ADMIN_EMAIL."
  );
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function main() {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, account_status")
    .eq("email", email)
    .single();

  if (profileError || !profile) {
    throw new Error(`No profile found for ${email}. Register and verify the account first.`);
  }

  const { data: role, error: roleError } = await supabase
    .from("roles")
    .select("id, name")
    .eq("name", "super_admin")
    .single();

  if (roleError || !role) {
    throw new Error("Role 'super_admin' not found. Run migration 003_seed_rbac.sql first.");
  }

  const { error: assignError } = await supabase.from("user_roles").upsert(
    {
      user_id: profile.id,
      role_id: role.id,
      assigned_by: null
    },
    { onConflict: "user_id,role_id" }
  );

  if (assignError) {
    throw new Error(`Failed to assign super_admin role: ${assignError.message}`);
  }

  await supabase.from("admin_audit_logs").insert({
    actor_user_id: null,
    action: "BOOTSTRAP_SUPER_ADMIN",
    target_type: "user",
    target_id: profile.id,
    metadata: { email: profile.email, method: "cli_bootstrap" }
  });

  console.log(`Successfully provisioned super_admin role for ${profile.email} (${profile.id}).`);
}

main().catch((err) => {
  console.error("Provisioning failed:", err.message);
  process.exit(1);
});

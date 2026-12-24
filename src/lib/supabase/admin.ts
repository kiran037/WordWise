import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/config/env";

/**
 * Privileged Supabase admin client using SUPABASE_SECRET_KEY (`sb_secret_...`).
 *
 * SECURITY RULES:
 * - Protected by `import "server-only"` so Next.js refuses to bundle it for browsers.
 * - Bypasses RLS: use ONLY for strictly verified Super Admin / system workflows.
 * - NEVER use for ordinary student reads/writes.
 */
export function createSupabaseAdminClient() {
  const { supabaseUrl } = getPublicEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? "";

  if (!supabaseUrl || !secretKey || secretKey.includes("YOUR_")) {
    throw new Error("SUPABASE_SECRET_KEY is not configured on the server.");
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

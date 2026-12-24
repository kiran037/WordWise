import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getApiEnv } from "../config/env.js";
import { ApiError } from "./errors.js";

/**
 * Creates a request-scoped Supabase client acting strictly as the caller (RLS enforced!).
 */
export function createUserSupabaseClient(accessToken?: string): SupabaseClient {
  const env = getApiEnv();
  if (!env.isSupabaseConfigured) {
    throw new ApiError(
      503,
      "SUPABASE_UNCONFIGURED",
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY on the API server."
    );
  }
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined
  });
}

/**
 * Creates a privileged service-role Supabase client for strictly trusted server operations
 * (e.g., server-side quiz grading, audit log writes, Super Admin role management).
 * NEVER exposed to client requests.
 */
export function createAdminSupabaseClient(): SupabaseClient {
  const env = getApiEnv();
  if (!env.isAdminConfigured) {
    throw new ApiError(
      503,
      "SUPABASE_ADMIN_UNCONFIGURED",
      "Server-side SUPABASE_SECRET_KEY is not configured in apps/api/.env."
    );
  }
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export async function writeAuditLog(params: {
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = createAdminSupabaseClient();
    await admin.from("admin_audit_logs").insert({
      actor_user_id: params.actorUserId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId,
      metadata: params.metadata ?? {}
    });
  } catch {
    // Audit helper never masks primary response errors, though deployments log failures
    console.warn("[WordWise Audit Warning] Could not record audit log:", params.action);
  }
}

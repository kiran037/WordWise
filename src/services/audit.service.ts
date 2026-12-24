import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuditEventInput {
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}

/**
 * Writes an immutable record into public.admin_audit_logs.
 * Allowed by RLS only for authenticated admin / super_admin actors.
 */
export async function recordAdminAuditLog(input: AuditEventInput): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("admin_audit_logs").insert({
    actor_user_id: input.actorUserId,
    action: input.action,
    target_type: input.targetType,
    target_id: input.targetId,
    metadata: input.metadata ?? {}
  });

  if (error) {
    console.error("[WordWise Audit Error]", error.message);
  }
}

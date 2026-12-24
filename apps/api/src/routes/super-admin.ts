import { Router } from "express";
import { ApiError, asyncRoute, parseOrThrow, sendOk } from "../lib/errors.js";
import {
  aiFeaturePatchSchema,
  platformSettingPutSchema,
  roleChangeSchema
} from "../lib/schemas.js";
import { createAdminSupabaseClient, createUserSupabaseClient, writeAuditLog } from "../lib/supabase.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

export const superAdminRouter = Router();
superAdminRouter.use(requireAuth);
superAdminRouter.use(requireRole("super_admin"));

superAdminRouter.get(
  "/roles",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("roles")
      .select("id, name, description, role_permissions(permissions(name, description))")
      .order("name", { ascending: true });
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch roles.");
    return sendOk(res, { roles: data ?? [] });
  })
);

superAdminRouter.post(
  "/roles/assign",
  asyncRoute(async (req, res) => {
    const { targetUserId, roleName } = parseOrThrow(roleChangeSchema, req.body);
    if (targetUserId === req.auth!.userId) {
      throw new ApiError(400, "SELF_ESCALATION_BLOCKED", "Users cannot modify their own roles.");
    }
    const admin = createAdminSupabaseClient();
    const { data: role } = await admin.from("roles").select("id").eq("name", roleName).single();
    if (!role) throw new ApiError(404, "ROLE_NOT_FOUND", "Role does not exist.");

    const { error } = await admin.from("user_roles").upsert(
      { user_id: targetUserId, role_id: role.id, assigned_by: req.auth!.userId },
      { onConflict: "user_id,role_id" }
    );
    if (error) throw new ApiError(400, "ROLE_ASSIGN_ERROR", error.message);

    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "role.assign",
      targetType: "user",
      targetId: targetUserId,
      metadata: { roleName }
    });
    return sendOk(res, { assigned: true, targetUserId, roleName });
  })
);

superAdminRouter.post(
  "/roles/revoke",
  asyncRoute(async (req, res) => {
    const { targetUserId, roleName } = parseOrThrow(roleChangeSchema, req.body);
    if (targetUserId === req.auth!.userId) {
      throw new ApiError(400, "SELF_ACTION_BLOCKED", "Users cannot revoke their own roles.");
    }
    const admin = createAdminSupabaseClient();
    const { data: role } = await admin.from("roles").select("id").eq("name", roleName).single();
    if (!role) throw new ApiError(404, "ROLE_NOT_FOUND", "Role does not exist.");

    // Guard last active Super Admin at application layer too (DB trigger also enforces!)
    if (roleName === "super_admin") {
      const { data: remaining } = await admin
        .from("user_roles")
        .select("user_id, profiles!inner(account_status)")
        .eq("role_id", role.id)
        .neq("user_id", targetUserId);
      const activeCount = (remaining ?? []).filter((r) => {
        const rel = r.profiles as { account_status?: string } | Array<{ account_status?: string }>;
        const prof = Array.isArray(rel) ? rel[0] : rel;
        return prof?.account_status === "active";
      }).length;
      if (activeCount < 1) {
        throw new ApiError(
          409,
          "LAST_SUPER_ADMIN",
          "Cannot revoke role from the last active Super Admin."
        );
      }
    }

    const { error } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", targetUserId)
      .eq("role_id", role.id);
    if (error) throw new ApiError(400, "ROLE_REVOKE_ERROR", error.message);

    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "role.revoke",
      targetType: "user",
      targetId: targetUserId,
      metadata: { roleName }
    });
    return sendOk(res, { revoked: true, targetUserId, roleName });
  })
);

superAdminRouter.get(
  "/platform-settings",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb.from("platform_settings").select("*").order("key");
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch platform settings.");
    return sendOk(res, { settings: data ?? [] });
  })
);

superAdminRouter.put(
  "/platform-settings",
  asyncRoute(async (req, res) => {
    const body = parseOrThrow(platformSettingPutSchema, req.body);
    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("platform_settings").upsert(
      { key: body.key, value: body.value, updated_by: req.auth!.userId },
      { onConflict: "key" }
    );
    if (error) throw new ApiError(400, "SETTING_UPDATE_ERROR", error.message);
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "platform_setting.update",
      targetType: "platform_setting",
      targetId: body.key,
      metadata: { value: body.value }
    });
    return sendOk(res, { saved: true, key: body.key });
  })
);

superAdminRouter.get(
  "/ai-config",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb.from("ai_feature_config").select("*").order("feature_key");
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch AI config.");
    return sendOk(res, { features: data ?? [] });
  })
);

superAdminRouter.put(
  "/ai-config/:featureKey",
  asyncRoute(async (req, res) => {
    const featureKey = String(req.params.featureKey ?? "");
    const body = parseOrThrow(aiFeaturePatchSchema, req.body);
    const admin = createAdminSupabaseClient();
    const { error } = await admin
      .from("ai_feature_config")
      .update({
        enabled: body.enabled,
        daily_limit_per_user: body.dailyLimitPerUser,
        max_input_chars: body.maxInputChars
      })
      .eq("feature_key", featureKey);
    if (error) throw new ApiError(400, "AI_CONFIG_ERROR", error.message);
    await writeAuditLog({
      actorUserId: req.auth!.userId,
      action: "ai_config.update",
      targetType: "ai_feature_config",
      targetId: featureKey,
      metadata: { enabled: body.enabled, dailyLimitPerUser: body.dailyLimitPerUser }
    });
    return sendOk(res, { updated: true });
  })
);

superAdminRouter.get(
  "/audit-logs",
  asyncRoute(async (req, res) => {
    const sb = createUserSupabaseClient(req.auth!.accessToken);
    const { data, error } = await sb
      .from("admin_audit_logs")
      .select("id, actor_user_id, action, target_type, target_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new ApiError(500, "DB_ERROR", "Could not fetch audit logs.");
    return sendOk(res, { logs: data ?? [] });
  })
);

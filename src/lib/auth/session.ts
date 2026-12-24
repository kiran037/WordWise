import "server-only";

import { getPublicEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ROLE_PERMISSIONS, type AuthContext, type DatabaseRoleName, type PermissionName } from "@/types/rbac";

/**
 * Loads the verified authenticated user, profile status, assigned roles,
 * and flattened permissions from Supabase Auth + PostgreSQL.
 *
 * Returns `null` when unauthenticated or when Supabase is not configured.
 * Never trusts client-provided role or user ID values.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  if (!getPublicEnv().isSupabaseConfigured) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, account_status")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("roles(name)")
      .eq("user_id", user.id)
  ]);

  const roles: DatabaseRoleName[] = [];
  if (Array.isArray(roleRows)) {
    for (const row of roleRows) {
      const roleEntry = row.roles as { name?: string } | { name?: string }[] | null;
      const roleName = Array.isArray(roleEntry) ? roleEntry[0]?.name : roleEntry?.name;
      if (roleName === "student" || roleName === "admin" || roleName === "super_admin") {
        roles.push(roleName);
      }
    }
  }

  const permissionSet = new Set<PermissionName>();
  for (const role of roles) {
    for (const perm of ROLE_PERMISSIONS[role]) {
      permissionSet.add(perm);
    }
  }

  const accountStatus =
    profile?.account_status === "suspended" || profile?.account_status === "pending"
      ? profile.account_status
      : "active";

  return {
    userId: user.id,
    email: profile?.email ?? user.email ?? "",
    fullName: profile?.full_name ?? "",
    avatarUrl: profile?.avatar_url ?? null,
    accountStatus,
    roles,
    permissions: accountStatus === "active" ? Array.from(permissionSet) : []
  };
}

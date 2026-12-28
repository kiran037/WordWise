import "server-only";

import { cache } from "react";
import { getPublicEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ROLE_PERMISSIONS, type AuthContext, type DatabaseRoleName, type PermissionName } from "@/types/rbac";

/**
 * Loads the verified authenticated user, profile status, assigned roles,
 * and flattened permissions from Supabase Auth + PostgreSQL.
 *
 * PERFORMANCE:
 * - Wrapped in React `cache()` so Layout + Page + nested Server Components share
 *   a single execution per HTTP request (eliminates duplicate 2–3x auth waterfalls).
 * - Uses Supabase `getClaims()` for fast local ES256 JWKS signature verification
 *   (< 1 ms warm) with automatic fallback to `getUser()` when needed.
 *
 * SECURITY:
 * - Returns `null` when unauthenticated or when Supabase is not configured.
 * - Always fetches authoritative `account_status` and `roles` from PostgreSQL.
 * - Never trusts client-provided role or user ID values.
 */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  if (!getPublicEnv().isSupabaseConfigured) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  let userId: string | null = null;
  let userEmail = "";

  // Fast path: ES256 JWKS signature verification (zero remote RTT when JWKS is warm)
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (!claimsError && typeof claimsData?.claims?.sub === "string" && claimsData.claims.sub.length > 0) {
    userId = claimsData.claims.sub;
    userEmail = typeof claimsData.claims.email === "string" ? claimsData.claims.email : "";
  } else {
    // Fallback to live Auth server check (covers HS256 projects or refresh edge cases)
    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return null;
    }
    userId = user.id;
    userEmail = user.email ?? "";
  }

  const [{ data: profile }, { data: roleRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, avatar_url, account_status")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("user_roles")
      .select("roles(name)")
      .eq("user_id", userId)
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
    userId,
    email: profile?.email ?? userEmail,
    fullName: profile?.full_name ?? "",
    avatarUrl: profile?.avatar_url ?? null,
    accountStatus,
    roles,
    permissions: accountStatus === "active" ? Array.from(permissionSet) : []
  };
});

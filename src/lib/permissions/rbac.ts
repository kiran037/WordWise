import "server-only";

import { getAuthContext } from "@/lib/auth/session";
import type { AuthContext, DatabaseRoleName, PermissionName } from "@/types/rbac";

export class AuthorizationError extends Error {
  constructor(
    public readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "ACCOUNT_SUSPENDED",
    public readonly status: 401 | 403,
    message: string
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function hasRole(ctx: AuthContext | null, role: DatabaseRoleName): boolean {
  if (!ctx || ctx.accountStatus !== "active") return false;
  return ctx.roles.includes(role);
}

export function hasPermission(ctx: AuthContext | null, permission: PermissionName): boolean {
  if (!ctx || ctx.accountStatus !== "active") return false;
  return ctx.permissions.includes(permission);
}

export function canAccess(
  ctx: AuthContext | null,
  requirement: PermissionName | { role: DatabaseRoleName } | { anyOf: PermissionName[] }
): boolean {
  if (!ctx || ctx.accountStatus !== "active") return false;
  if (typeof requirement === "string") return hasPermission(ctx, requirement);
  if ("role" in requirement) return hasRole(ctx, requirement.role);
  return requirement.anyOf.some((p) => hasPermission(ctx, p));
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) {
    throw new AuthorizationError("UNAUTHORIZED", 401, "Authentication required.");
  }
  if (ctx.accountStatus === "suspended") {
    throw new AuthorizationError("ACCOUNT_SUSPENDED", 403, "This account has been suspended.");
  }
  return ctx;
}

export async function requireRole(role: DatabaseRoleName): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (!hasRole(ctx, role)) {
    throw new AuthorizationError("FORBIDDEN", 403, `Requires '${role}' role.`);
  }
  return ctx;
}

export async function requirePermission(permission: PermissionName): Promise<AuthContext> {
  const ctx = await requireAuth();
  if (!hasPermission(ctx, permission)) {
    throw new AuthorizationError("FORBIDDEN", 403, `Missing permission: '${permission}'.`);
  }
  return ctx;
}

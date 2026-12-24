import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../lib/errors.js";
import { createUserSupabaseClient } from "../lib/supabase.js";

export type AppRole = "student" | "admin" | "super_admin";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  fullName: string;
  accountStatus: string;
  roles: AppRole[];
  permissions: string[];
  accessToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}

/**
 * Verifies the Bearer Supabase JWT server-side via supabase.auth.getUser(token),
 * then loads authoritative profile status, roles, and permissions from PostgreSQL.
 * NEVER trusts role/permission claims sent by the client.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new ApiError(401, "UNAUTHENTICATED", "Missing or invalid Authorization Bearer token.");
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (token.length < 16) {
      throw new ApiError(401, "UNAUTHENTICATED", "Malformed access token.");
    }

    const sb = createUserSupabaseClient(token);
    const {
      data: { user },
      error: authErr
    } = await sb.auth.getUser(token);

    if (authErr || !user) {
      throw new ApiError(401, "UNAUTHENTICATED", "Invalid or expired session token.");
    }

    // Parallelize independent profile & role lookups (saves ~180ms RTT per request)
    const [{ data: profile, error: profErr }, { data: roleRows }] = await Promise.all([
      sb
        .from("profiles")
        .select("id, full_name, email, account_status")
        .eq("id", user.id)
        .maybeSingle(),
      sb.from("user_roles").select("roles(id, name)").eq("user_id", user.id)
    ]);

    if (profErr || !profile) {
      throw new ApiError(403, "PROFILE_MISSING", "Authenticated user profile not found.");
    }
    if (profile.account_status !== "active") {
      throw new ApiError(403, "ACCOUNT_SUSPENDED", "This account is currently suspended.");
    }

    const roleNames: AppRole[] = [];
    const roleIds: string[] = [];
    for (const r of roleRows ?? []) {
      const roleRel = r.roles as { id?: string; name?: AppRole } | Array<{ id?: string; name?: AppRole }> | null;
      const role = Array.isArray(roleRel) ? roleRel[0] : roleRel;
      if (role?.name && !roleNames.includes(role.name)) {
        roleNames.push(role.name);
      }
      if (role?.id) roleIds.push(role.id);
    }

    let permissions: string[] = [];
    if (roleIds.length > 0) {
      const { data: permRows } = await sb
        .from("role_permissions")
        .select("permissions(name)")
        .in("role_id", roleIds);
      const set = new Set<string>();
      for (const pr of permRows ?? []) {
        const permRel = pr.permissions as { name?: string } | Array<{ name?: string }> | null;
        const perm = Array.isArray(permRel) ? permRel[0] : permRel;
        if (perm?.name) set.add(perm.name);
      }
      permissions = Array.from(set);
    }

    req.auth = {
      userId: user.id,
      email: profile.email ?? user.email ?? "",
      fullName: profile.full_name ?? "",
      accountStatus: profile.account_status,
      roles: roleNames,
      permissions,
      accessToken: token
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles: AppRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new ApiError(401, "UNAUTHENTICATED", "Authentication required."));
    }
    const ok = allowedRoles.some((r) => req.auth!.roles.includes(r));
    if (!ok) {
      return next(
        new ApiError(403, "FORBIDDEN", "Insufficient role privileges for this resource.")
      );
    }
    return next();
  };
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new ApiError(401, "UNAUTHENTICATED", "Authentication required."));
    }
    if (!req.auth.permissions.includes(permission) && !req.auth.roles.includes("super_admin")) {
      return next(
        new ApiError(403, "FORBIDDEN", `Missing required permission: ${permission}.`)
      );
    }
    return next();
  };
}

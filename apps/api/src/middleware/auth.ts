import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { getApiEnv } from "../config/env.js";
import { ApiError } from "../lib/errors.js";
import { createUserSupabaseClient } from "../lib/supabase.js";

/**
 * Bounded short-TTL in-memory cache for verified AuthenticatedContext entries.
 * - Keyed by SHA-256 hash of the JWT (NEVER stores raw tokens in memory keys!).
 * - TTL is 30s (capped to token's own remaining expiry) — eliminates ~500-900ms
 *   of repeated getUser() + profiles + roles + permissions RTTs on burst navigations.
 * - Invalidated instantly on suspension/role changes via `invalidateAuthCacheForUser()`.
 */
const AUTH_CACHE_TTL_MS = 30_000;
const AUTH_CACHE_MAX = 500;
const authContextCache = new Map<string, { ctx: AuthenticatedContext; expiresAt: number }>();

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function invalidateAuthCacheForUser(userId: string): void {
  for (const [key, entry] of authContextCache.entries()) {
    if (entry.ctx.userId === userId) {
      authContextCache.delete(key);
    }
  }
}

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

interface DecodedJwtMeta {
  expIso: string | null;
  isExpired: boolean;
  issuerHost: string | null;
}

/**
 * Safely decodes non-sensitive JWT metadata (`exp`, `iss` host) strictly for diagnostics
 * and project-mismatch detection. NEVER logs raw tokens, headers, cookies, or PII.
 */
function inspectJwtMeta(token: string): DecodedJwtMeta {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return { expIso: null, isExpired: false, issuerHost: null };
  }
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
      exp?: unknown;
      iss?: unknown;
    };
    const expSec = typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp : null;
    let issuerHost: string | null = null;
    if (typeof payload.iss === "string") {
      try {
        issuerHost = new URL(payload.iss).host;
      } catch {
        issuerHost = null;
      }
    }
    return {
      expIso: expSec !== null ? new Date(expSec * 1000).toISOString() : null,
      isExpired: expSec !== null ? expSec <= Math.floor(Date.now() / 1000) : false,
      issuerHost
    };
  } catch {
    return { expIso: null, isExpired: false, issuerHost: null };
  }
}

function getConfiguredSupabaseHost(): string | null {
  try {
    return new URL(getApiEnv().supabaseUrl).host;
  } catch {
    return null;
  }
}

function logAuthBoundary(fields: {
  requestId: string;
  headerPresent: boolean;
  tokenPresent: boolean;
  meta?: DecodedJwtMeta;
  configuredHost?: string | null;
  verifyStatus?: number | string;
  supabaseCode?: string | null;
  category: string;
}) {
  const line =
    `[WordWise Auth] boundary=api-requireAuth requestId=${fields.requestId} ` +
    `headerPresent=${fields.headerPresent} tokenPresent=${fields.tokenPresent} ` +
    `tokenExp=${fields.meta?.expIso ?? "none"} tokenExpired=${fields.meta?.isExpired ?? false} ` +
    `issuerHost=${fields.meta?.issuerHost ?? "none"} configuredHost=${fields.configuredHost ?? "none"} ` +
    `verifyStatus=${fields.verifyStatus ?? "n/a"} supabaseCode=${fields.supabaseCode ?? "none"} ` +
    `category=${fields.category}`;
  if (fields.category === "OK") {
    console.info(line);
  } else {
    console.warn(line);
  }
}

/**
 * Verifies the Bearer Supabase JWT server-side via supabase.auth.getUser(token),
 * then loads authoritative profile status, roles, and permissions from PostgreSQL.
 * NEVER trusts role/permission claims sent by the client.
 * Distinguishes project/key mismatches from expired/invalid tokens without exposing secrets.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "n/a";
  try {
    const authHeader = req.headers.authorization;
    const headerPresent = Boolean(authHeader);
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      logAuthBoundary({
        requestId,
        headerPresent,
        tokenPresent: false,
        category: "MISSING_HEADER"
      });
      throw new ApiError(401, "UNAUTHENTICATED", "Missing or invalid Authorization Bearer token.");
    }
    const token = authHeader.slice("Bearer ".length).trim();
    if (token.length < 16) {
      logAuthBoundary({
        requestId,
        headerPresent: true,
        tokenPresent: Boolean(token),
        category: "MALFORMED_TOKEN"
      });
      throw new ApiError(401, "UNAUTHENTICATED", "Malformed access token.");
    }

    const meta = inspectJwtMeta(token);
    const configuredHost = getConfiguredSupabaseHost();

    // Detect cross-project Supabase URL mismatch between frontend (Vercel) & backend (Render)
    if (meta.issuerHost && configuredHost && meta.issuerHost !== configuredHost) {
      logAuthBoundary({
        requestId,
        headerPresent: true,
        tokenPresent: true,
        meta,
        configuredHost,
        verifyStatus: 401,
        category: "PROJECT_MISMATCH"
      });
      throw new ApiError(
        401,
        "AUTH_CONFIG_MISMATCH",
        "Backend SUPABASE_URL does not match the frontend Supabase project. Verify Vercel and Render environment variables."
      );
    }

    // Check short-TTL verified auth context cache (keyed by SHA-256 of JWT, never raw token)
    const tokenKey = hashToken(token);
    const cachedAuth = authContextCache.get(tokenKey);
    if (cachedAuth && Date.now() < cachedAuth.expiresAt && !meta.isExpired) {
      req.auth = { ...cachedAuth.ctx, accessToken: token };
      return next();
    }
    if (cachedAuth) {
      authContextCache.delete(tokenKey);
    }

    const sb = createUserSupabaseClient(token);
    let userId: string | null = null;
    let userEmail = "";

    // Fast path: ES256 JWKS verification via `getClaims()` (< 1 ms warm!)
    const { data: claimsData, error: claimsErr } = await sb.auth.getClaims(token);
    if (!claimsErr && typeof claimsData?.claims?.sub === "string" && claimsData.claims.sub.length > 0) {
      userId = claimsData.claims.sub;
      userEmail = typeof claimsData.claims.email === "string" ? claimsData.claims.email : "";
    } else {
      // Fallback to live Auth server verification (HS256 compatibility / exact error classification)
      const {
        data: { user },
        error: authErr
      } = await sb.auth.getUser(token);

      if (authErr || !user) {
        const errStatus = (authErr as { status?: number } | null)?.status;
        const errCode = (authErr as { code?: string } | null)?.code ?? null;
        const errMsg = (authErr?.message ?? "").toLowerCase();

        if (errMsg.includes("invalid api key") || errMsg.includes("api key")) {
          logAuthBoundary({
            requestId,
            headerPresent: true,
            tokenPresent: true,
            meta,
            configuredHost,
            verifyStatus: errStatus ?? 401,
            supabaseCode: errCode,
            category: "SUPABASE_API_KEY_INVALID"
          });
          throw new ApiError(
            503,
            "AUTH_CONFIG_MISMATCH",
            "Backend SUPABASE_PUBLISHABLE_KEY was rejected by Supabase. Verify Render environment variables."
          );
        }

        if (errStatus !== undefined && errStatus >= 500) {
          logAuthBoundary({
            requestId,
            headerPresent: true,
            tokenPresent: true,
            meta,
            configuredHost,
            verifyStatus: errStatus,
            supabaseCode: errCode,
            category: "AUTH_UPSTREAM_ERROR"
          });
          throw new ApiError(
            502,
            "AUTH_SERVICE_UNAVAILABLE",
            "Could not verify session with Supabase Auth. Please try again."
          );
        }

        const category = meta.isExpired || errMsg.includes("expired") ? "TOKEN_EXPIRED" : "TOKEN_INVALID";
        logAuthBoundary({
          requestId,
          headerPresent: true,
          tokenPresent: true,
          meta,
          configuredHost,
          verifyStatus: errStatus ?? 401,
          supabaseCode: errCode,
          category
        });
        throw new ApiError(
          401,
          "UNAUTHENTICATED",
          category === "TOKEN_EXPIRED"
            ? "Your session expired. Please sign in again."
            : "Invalid or expired session token."
        );
      }
      userId = user.id;
      userEmail = user.email ?? "";
    }

    logAuthBoundary({
      requestId,
      headerPresent: true,
      tokenPresent: true,
      meta,
      configuredHost,
      verifyStatus: 200,
      category: "OK"
    });

    // Parallelize independent profile & role lookups (saves ~180ms RTT per request)
    const [{ data: profile, error: profErr }, { data: roleRows }] = await Promise.all([
      sb
        .from("profiles")
        .select("id, full_name, email, account_status")
        .eq("id", userId)
        .maybeSingle(),
      sb.from("user_roles").select("roles(id, name)").eq("user_id", userId)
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

    const authCtx: AuthenticatedContext = {
      userId,
      email: profile.email ?? userEmail,
      fullName: profile.full_name ?? "",
      accountStatus: profile.account_status,
      roles: roleNames,
      permissions,
      accessToken: token
    };

    // Store short-TTL context WITHOUT retaining raw accessToken inside the cache entry
    if (authContextCache.size >= AUTH_CACHE_MAX) {
      const oldest = authContextCache.keys().next().value;
      if (oldest !== undefined) authContextCache.delete(oldest);
    }
    const tokenExpMs = meta.expIso ? new Date(meta.expIso).getTime() : Date.now() + AUTH_CACHE_TTL_MS;
    const expiresAt = Math.min(Date.now() + AUTH_CACHE_TTL_MS, tokenExpMs - 5_000);
    if (expiresAt > Date.now() + 1_000) {
      authContextCache.set(tokenKey, {
        ctx: { ...authCtx, accessToken: "" },
        expiresAt
      });
    }

    req.auth = authCtx;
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

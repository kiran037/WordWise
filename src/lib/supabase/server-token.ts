import "server-only";

import { getPublicEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Safely decodes non-sensitive JWT metadata (`exp`, `iss` host) strictly for diagnostics
 * and proactive refresh checks. NEVER logs or returns raw tokens or PII claims.
 */
export interface JwtMetadata {
  expIso: string | null;
  expSeconds: number | null;
  isExpired: boolean;
  secondsRemaining: number | null;
  issuerHost: string | null;
}

export function inspectJwtMetadata(token: string | undefined | null): JwtMetadata {
  if (!token) {
    return {
      expIso: null,
      expSeconds: null,
      isExpired: true,
      secondsRemaining: null,
      issuerHost: null
    };
  }
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return {
      expIso: null,
      expSeconds: null,
      isExpired: false,
      secondsRemaining: null,
      issuerHost: null
    };
  }
  try {
    const raw = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(raw) as { exp?: unknown; iss?: unknown };
    const expSeconds = typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp : null;
    const nowSec = Math.floor(Date.now() / 1000);
    const secondsRemaining = expSeconds !== null ? expSeconds - nowSec : null;
    let issuerHost: string | null = null;
    if (typeof payload.iss === "string") {
      try {
        issuerHost = new URL(payload.iss).host;
      } catch {
        issuerHost = null;
      }
    }
    return {
      expIso: expSeconds !== null ? new Date(expSeconds * 1000).toISOString() : null,
      expSeconds,
      isExpired: secondsRemaining !== null ? secondsRemaining <= 0 : false,
      secondsRemaining,
      issuerHost
    };
  } catch {
    return {
      expIso: null,
      expSeconds: null,
      isExpired: false,
      secondsRemaining: null,
      issuerHost: null
    };
  }
}

export interface ServerAccessTokenResult {
  accessToken: string | null;
  refreshed: boolean;
  metadata: JwtMetadata;
  failureCategory: "NONE" | "MISSING_SESSION" | "REFRESH_FAILED" | "SUPABASE_UNCONFIGURED";
}

const REFRESH_LEEWAY_SECONDS = 60;

/**
 * Retrieves a fresh Supabase access token from server-side SSR cookies.
 * Proactively calls `refreshSession()` when missing, expired, within 60s of expiry,
 * or when `forceRefresh` is requested (e.g. after a single 401 retry).
 */
export async function getVerifiedServerAccessToken(options: {
  source: string;
  requestId?: string;
  forceRefresh?: boolean;
}): Promise<ServerAccessTokenResult> {
  if (!getPublicEnv().isSupabaseConfigured) {
    return {
      accessToken: null,
      refreshed: false,
      metadata: inspectJwtMetadata(null),
      failureCategory: "SUPABASE_UNCONFIGURED"
    };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return {
      accessToken: null,
      refreshed: false,
      metadata: inspectJwtMetadata(null),
      failureCategory: "SUPABASE_UNCONFIGURED"
    };
  }

  const {
    data: { session }
  } = await supabase.auth.getSession();

  let accessToken = session?.access_token ?? null;
  let metadata = inspectJwtMetadata(accessToken);
  let refreshed = false;
  let failureCategory: ServerAccessTokenResult["failureCategory"] = accessToken
    ? "NONE"
    : "MISSING_SESSION";

  const needsRefresh =
    Boolean(options.forceRefresh) ||
    !accessToken ||
    metadata.isExpired ||
    (metadata.secondsRemaining !== null && metadata.secondsRemaining < REFRESH_LEEWAY_SECONDS);

  if (needsRefresh) {
    try {
      const { data: refreshData, error: refreshErr } = await supabase.auth.refreshSession();
      if (!refreshErr && refreshData.session?.access_token) {
        accessToken = refreshData.session.access_token;
        metadata = inspectJwtMetadata(accessToken);
        refreshed = true;
        failureCategory = "NONE";
      } else if (!accessToken || metadata.isExpired || options.forceRefresh) {
        accessToken = null;
        failureCategory = session ? "REFRESH_FAILED" : "MISSING_SESSION";
      }
    } catch {
      if (!accessToken || metadata.isExpired || options.forceRefresh) {
        accessToken = null;
        failureCategory = "REFRESH_FAILED";
      }
    }
  }

  console.info(
    `[WordWise Auth] boundary=${options.source} requestId=${options.requestId ?? "n/a"} ` +
      `sessionPresent=${Boolean(session)} tokenPresent=${Boolean(accessToken)} ` +
      `refreshed=${refreshed} tokenExp=${metadata.expIso ?? "none"} ` +
      `tokenExpired=${metadata.isExpired} issuerHost=${metadata.issuerHost ?? "none"} ` +
      `category=${failureCategory}`
  );

  return { accessToken, refreshed, metadata, failureCategory };
}

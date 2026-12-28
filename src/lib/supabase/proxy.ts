import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/config/env";
import { ROUTES } from "@/config/site";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/vocabulary",
  "/categories",
  "/learn",
  "/quiz",
  "/quizzes",
  "/progress",
  "/bookmarks",
  "/profile",
  "/settings",
  "/ai",
  "/revision",
  "/admin"
];

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.includes("-auth-token"));
}

/**
 * Refreshes cookie-based Supabase Auth sessions and redirects unauthenticated visitors
 * away from protected route groups.
 *
 * PERFORMANCE:
 * - Skips remote Auth calls entirely on public routes when no auth cookie is present.
 * - Uses Supabase `getClaims()` (local ES256 JWKS verification in < 1 ms) instead of
 *   a ~500-700 ms remote `/auth/v1/user` HTTP call on every navigation & prefetch.
 * - Role/permission authorization is ALWAYS verified again inside Server Components,
 *   Route Handlers, Server Actions, and PostgreSQL RLS policies.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { supabaseUrl, supabasePublishableKey, isSupabaseConfigured } = getPublicEnv();
  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // If Supabase env vars are not yet configured, fail closed on protected routes
  if (!isSupabaseConfigured) {
    if (isProtected) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = ROUTES.login;
      loginUrl.searchParams.set("reason", "unconfigured");
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Fast path: anonymous visitor on public pages or API health checks — zero network RTT
  const hasCookie = hasSupabaseAuthCookie(request);
  if (!hasCookie) {
    if (isProtected) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = ROUTES.login;
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      }
    }
  });

  // Cryptographically verify JWT via ES256 JWKS (`getClaims`) — refreshes automatically if expired
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const isAuthenticated = !claimsError && Boolean(claimsData?.claims?.sub);

  if (!isAuthenticated && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = ROUTES.login;
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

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

/**
 * Refreshes cookie-based Supabase Auth sessions on every request and redirects
 * unauthenticated visitors away from protected route groups.
 *
 * Note: Role/permission authorization is ALWAYS verified again inside Server Components,
 * Route Handlers, Server Actions, and PostgreSQL RLS policies.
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

  // Always use getUser() so the JWT is verified server-side with Supabase Auth
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = ROUTES.login;
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/config/env";
import { ROUTES } from "@/config/site";

/**
 * Handles Supabase Auth email verification & OAuth PKCE code exchange.
 * Protects against open redirects by allowing only relative single-slash paths.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? ROUTES.dashboard;
  const safeNext = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : ROUTES.dashboard;

  if (!getPublicEnv().isSupabaseConfigured) {
    return NextResponse.redirect(`${origin}${ROUTES.login}?reason=unconfigured`);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}${ROUTES.login}?error=auth_callback_failed`);
}

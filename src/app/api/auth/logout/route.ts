import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/config/env";
import { ROUTES } from "@/config/site";

export async function POST(request: NextRequest) {
  if (getPublicEnv().isSupabaseConfigured) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}${ROUTES.login}`, { status: 303 });
}

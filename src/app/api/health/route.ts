import { getPublicEnv } from "@/config/env";
import { SITE_CONFIG } from "@/config/site";
import { apiSuccess } from "@/lib/api/response";

export async function GET() {
  const { isSupabaseConfigured, googleOAuthEnabled } = getPublicEnv();

  return apiSuccess({
    service: SITE_CONFIG.name,
    version: "2.0.0-alpha.1",
    backendApiConfigured: Boolean(process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_URL),
    status: "ok",
    supabaseConfigured: isSupabaseConfigured,
    googleOAuthEnabled,
    timestamp: new Date().toISOString()
  });
}

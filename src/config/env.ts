/**
 * Safe environment variable accessors.
 * Never imports or exposes server-only secrets inside Client Components.
 */

function cleanEnv(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function getPublicEnv() {
  const supabaseUrl = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
  const supabasePublishableKey = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const siteUrl = cleanEnv(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000";
  const googleOAuthEnabled = cleanEnv(process.env.NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH) === "true";

  const isSupabaseConfigured =
    supabaseUrl.startsWith("https://") &&
    !supabaseUrl.includes("YOUR_PROJECT_REF") &&
    supabasePublishableKey.length > 20 &&
    !supabasePublishableKey.includes("YOUR_SUPABASE_") &&
    !supabasePublishableKey.includes("YOUR_KEY");

  return {
    supabaseUrl,
    supabasePublishableKey,
    siteUrl,
    googleOAuthEnabled,
    isSupabaseConfigured
  };
}

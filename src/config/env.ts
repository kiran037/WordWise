/**
 * Safe environment variable accessors.
 * Never imports or exposes server-only secrets inside Client Components.
 */

export function getPublicEnv() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const googleOAuthEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH === "true";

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

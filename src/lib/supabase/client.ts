"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnv } from "@/config/env";

/**
 * Browser-side Supabase client (anon/publishable key only).
 * All queries are strictly constrained by PostgreSQL Row Level Security.
 */
export function createSupabaseBrowserClient() {
  const { supabaseUrl, supabasePublishableKey, isSupabaseConfigured } = getPublicEnv();

  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local."
    );
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}

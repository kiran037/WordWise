import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/config/env";

/**
 * Server Component / Server Action / Route Handler Supabase client.
 * Reads and persists cookie-based sessions safely using @supabase/ssr.
 */
export async function createSupabaseServerClient() {
  const { supabaseUrl, supabasePublishableKey, isSupabaseConfigured } = getPublicEnv();

  if (!isSupabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where cookies are read-only;
          // session refresh is handled automatically in src/proxy.ts.
        }
      }
    }
  });
}

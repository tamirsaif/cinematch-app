import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publicEnv, requireEnv } from "@/lib/env";

/**
 * Supabase client bound to the current request's cookies. Used ONLY for auth
 * (sessions, sign-in, sign-out). Table data never goes through Supabase's API.
 * Create a new one per request; never share it.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet)
            cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. Safe to ignore:
          // proxy.ts refreshes the session cookie on every request.
        }
      },
    },
  });
}

/**
 * Admin client with the service-role key. Bypasses everything, so it is used only for
 * Storage uploads and deleting auth users, and only after our own checks.
 */
export function createSupabaseAdminClient() {
  return createClient(publicEnv.supabaseUrl, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

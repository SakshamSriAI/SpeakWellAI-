import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseEnv } from "@/lib/validations/env.public";
import type { Database } from "@/types/database";

function isHttpsBrowser(): boolean {
  return typeof window !== "undefined" && window.location?.protocol === "https:";
}

/**
 * Creates a cookie-backed Supabase browser client via @supabase/ssr.
 * Session state is persisted in cookies (never localStorage) so SSR and
 * Route Handlers share the same session context.
 */
export function createBrowserSupabaseClient(): SupabaseClient<Database> {
  const { supabaseUrl, supabaseAnonKey } = getPublicSupabaseEnv();

  if (isHttpsBrowser()) {
    return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey, {
      cookieOptions: {
        secure: true,
      },
    });
  }

  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
}

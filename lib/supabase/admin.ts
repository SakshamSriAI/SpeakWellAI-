import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";
import { getAdminSupabaseEnv } from "@/lib/validations/env";
import type { Database } from "@/types/database";

/**
 * Creates a strictly server-only Supabase admin client using the service-role key.
 * Never import or invoke this module from browser/client code.
 */
export function createAdminSupabaseClient(): SupabaseClient<Database> {
  if (typeof window !== "undefined") {
    throw new AppError(
      ERROR_CODES.FORBIDDEN_CLIENT_USAGE,
      "Supabase admin client cannot be initialized in a browser environment.",
      500,
    );
  }

  const { supabaseUrl, supabaseServiceRoleKey } = getAdminSupabaseEnv();

  return createClient<Database>(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

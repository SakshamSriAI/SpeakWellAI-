import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isHttpsRequest } from "@/lib/supabase/server";
import { logger } from "@/lib/utils/logger";
import { getPublicSupabaseEnv, hasPublicSupabaseEnv } from "@/lib/validations/env.public";

/**
 * Refreshes Supabase SSR auth cookies on page navigations while preserving
 * all cookie writes and cache-control headers across multiple setAll invocations.
 */
export async function updateSupabaseSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({
    request,
  });

  if (!hasPublicSupabaseEnv()) {
    return response;
  }

  const { supabaseUrl, supabaseAnonKey } = getPublicSupabaseEnv();
  const pendingCookies = new Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >();
  const pendingHeaders: Record<string, string> = {};

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    ...(isHttpsRequest(request) ? { cookieOptions: { secure: true } } : {}),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>,
        headers: Record<string, string>,
      ) {
        for (const [key, value] of Object.entries(headers ?? {})) {
          pendingHeaders[key] = value;
        }

        for (const { name, value, options } of cookiesToSet) {
          const normalizedOptions =
            options.maxAge === 0 && !options.expires
              ? { ...options, expires: new Date(0) }
              : options;

          if (value === "" || normalizedOptions.maxAge === 0) {
            request.cookies.delete(name);
          } else {
            request.cookies.set(name, value);
          }

          pendingCookies.set(name, {
            name,
            value,
            options: normalizedOptions,
          });
        }

        response = NextResponse.next({
          request,
        });

        for (const cookie of pendingCookies.values()) {
          response.cookies.set(cookie.name, cookie.value, cookie.options);
        }

        for (const [key, value] of Object.entries(pendingHeaders)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Trigger JWT verification / token refresh so updated cookies are persisted to the response.
  try {
    await supabase.auth.getUser();
  } catch (error) {
    logger.warn("Supabase session refresh failed in proxy", { error });
  }

  return response;
}

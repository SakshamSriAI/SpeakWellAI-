import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { getPublicSupabaseEnv } from "@/lib/validations/env.public";
import type { Database } from "@/types/database";

const SUPABASE_AUTH_COOKIE_PATTERN = /^sb-.+-auth-token(?:\.\d+)?$/;

type CookieStore = Awaited<ReturnType<typeof cookies>>;

interface PendingCookieWrite {
  name: string;
  value: string;
  options: CookieOptions;
}

export function isHttpsRequest(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
  }
  return request.nextUrl.protocol === "https:";
}

export function hasSupabaseAuthCookies(
  cookieList: ReadonlyArray<{ name: string; value: string }>,
): boolean {
  return cookieList.some(
    (cookie) =>
      SUPABASE_AUTH_COOKIE_PATTERN.test(cookie.name) && cookie.value.trim().length > 0,
  );
}

function normalizeCookieOptions(options: CookieOptions): CookieOptions {
  if (options.maxAge === 0 && !options.expires) {
    return {
      ...options,
      expires: new Date(0),
    };
  }
  return options;
}

/**
 * Creates a request-scoped Supabase SSR client for Server Components and Server Actions.
 */
export async function createServerSupabaseClient(): Promise<SupabaseClient<Database>> {
  const cookieStore: CookieStore = await cookies();
  const { supabaseUrl, supabaseAnonKey } = getPublicSupabaseEnv();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>,
      ) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, normalizeCookieOptions(options));
          }
        } catch {
          // Ignored when called from a Server Component where response headers are immutable;
          // proxy.ts handles cookie refresh on page navigations.
        }
      },
    },
  });
}

export interface RouteHandlerSupabaseContext {
  supabase: SupabaseClient<Database>;
  hasAuthCookies: boolean;
  getResponseHeaders: () => Record<string, string>;
  applyToResponse: <T extends NextResponse>(response: T) => T;
}

/**
 * Creates a request-scoped Supabase SSR client for Next.js Route Handlers.
 * Reads cookies from the incoming NextRequest, tracks intra-request cookie updates,
 * and writes all Set-Cookie and Cache-Control headers directly onto the NextResponse.
 */
export async function createRouteHandlerSupabaseClient(
  request: NextRequest,
): Promise<RouteHandlerSupabaseContext> {
  const { supabaseUrl, supabaseAnonKey } = getPublicSupabaseEnv();
  const initialCookies = request.cookies.getAll();
  const hasAuthCookies = hasSupabaseAuthCookies(initialCookies);

  const cookieMap = new Map<string, string>(
    initialCookies.map((cookie) => [cookie.name, cookie.value]),
  );
  const pendingCookies = new Map<string, PendingCookieWrite>();
  const capturedHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    ...(isHttpsRequest(request) ? { cookieOptions: { secure: true } } : {}),
    cookies: {
      getAll() {
        return Array.from(cookieMap.entries()).map(([name, value]) => ({
          name,
          value,
        }));
      },
      setAll(
        cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>,
        headers: Record<string, string>,
      ) {
        for (const [key, value] of Object.entries(headers ?? {})) {
          capturedHeaders[key] = value;
        }

        for (const { name, value, options } of cookiesToSet) {
          const normalizedOptions = normalizeCookieOptions(options);
          if (value === "" || normalizedOptions.maxAge === 0) {
            cookieMap.delete(name);
          } else {
            cookieMap.set(name, value);
          }

          pendingCookies.set(name, {
            name,
            value,
            options: normalizedOptions,
          });
        }
      },
    },
  });

  return {
    supabase,
    hasAuthCookies,
    getResponseHeaders: () => ({ ...capturedHeaders }),
    applyToResponse<T extends NextResponse>(response: T): T {
      for (const { name, value, options } of pendingCookies.values()) {
        response.cookies.set(name, value, options);
      }
      for (const [key, value] of Object.entries(capturedHeaders)) {
        response.headers.set(key, value);
      }
      return response;
    },
  };
}

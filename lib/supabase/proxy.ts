import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isHttpsRequest } from "@/lib/supabase/server";
import { logger } from "@/lib/utils/logger";
import { sanitizeRedirectPath } from "@/lib/validations/auth";
import { getPublicSupabaseEnv, hasPublicSupabaseEnv } from "@/lib/validations/env.public";

const AUTH_PAGES = ["/login", "/signup", "/forgot-password"] as const;
const REGISTERED_ONLY_PAGES = ["/progress", "/profile", "/onboarding", "/reset-password"] as const;
const ONBOARDING_CHECK_PAGES = [
  "/progress",
  "/profile",
  "/practice",
  "/onboarding",
  "/login",
  "/signup",
] as const;

function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function matchesAnyPrefix(
  pathname: string,
  prefixes: readonly string[],
): boolean {
  return prefixes.some((prefix) => matchesRoutePrefix(pathname, prefix));
}

export interface RouteGuardInput {
  pathname: string;
  search: string;
  user: { id: string; is_anonymous?: boolean } | null;
  onboardingCompleted: boolean | null;
}

/**
 * Resolves whether a page navigation should be redirected based on authentication,
 * guest status, and onboarding completion. Returns null when access is allowed.
 */
export function resolveAuthRouteRedirect({
  pathname,
  search,
  user,
  onboardingCompleted,
}: RouteGuardInput): string | null {
  const isAuthPage = matchesAnyPrefix(pathname, AUTH_PAGES);
  const isOnboardingPage = matchesRoutePrefix(pathname, "/onboarding");
  const isProtectedRegisteredPage = matchesAnyPrefix(
    pathname,
    REGISTERED_ONLY_PAGES,
  );

  // 1. Unauthenticated users
  if (!user) {
    if (isProtectedRegisteredPage) {
      const nextTarget = sanitizeRedirectPath(`${pathname}${search}`, "/progress");
      return `/login?next=${encodeURIComponent(nextTarget)}`;
    }
    return null;
  }

  // 2. Anonymous guest users: preserve guest practice/progress/profile & signup upgrade
  if (user.is_anonymous) {
    if (isOnboardingPage) {
      return "/signup?next=%2Fonboarding";
    }
    if (matchesRoutePrefix(pathname, "/reset-password")) {
      return "/login?next=%2Freset-password";
    }
    return null;
  }

  // 3. Registered users with incomplete onboarding
  if (onboardingCompleted === false) {
    if (
      isAuthPage ||
      matchesRoutePrefix(pathname, "/progress") ||
      matchesRoutePrefix(pathname, "/profile") ||
      matchesRoutePrefix(pathname, "/practice")
    ) {
      return "/onboarding";
    }
    return null;
  }

  // 4. Registered users with completed onboarding (or safe fallback when profile lookup errored)
  if (isOnboardingPage || isAuthPage) {
    if (isAuthPage && search) {
      const params = new URLSearchParams(search);
      const requestedNext = sanitizeRedirectPath(params.get("next"), "/progress");
      if (
        !matchesAnyPrefix(requestedNext, AUTH_PAGES) &&
        !matchesRoutePrefix(requestedNext, "/onboarding")
      ) {
        return requestedNext;
      }
    }
    return "/progress";
  }

  return null;
}

/**
 * Refreshes Supabase SSR auth cookies on page navigations, enforces authentication
 * and onboarding route guards, and preserves all cookie writes and headers.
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

  const applyPendingToResponse = <T extends NextResponse>(target: T): T => {
    for (const cookie of pendingCookies.values()) {
      target.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    for (const [key, value] of Object.entries(pendingHeaders)) {
      target.headers.set(key, value);
    }
    return target;
  };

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

        response = applyPendingToResponse(
          NextResponse.next({
            request,
          }),
        );
      },
    },
  });

  // Trigger JWT verification / token refresh so updated cookies are persisted to the response.
  let user: { id: string; is_anonymous?: boolean } | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      user = data.user;
    }
  } catch (error) {
    logger.warn("Supabase session refresh failed in proxy", { error });
    return response;
  }

  const { pathname, search } = request.nextUrl;
  let onboardingCompleted: boolean | null = null;

  // Query onboarding status only for registered users visiting onboarding-gated routes.
  if (
    user &&
    !user.is_anonymous &&
    matchesAnyPrefix(pathname, ONBOARDING_CHECK_PAGES) &&
    typeof supabase.from === "function"
  ) {
    try {
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("onboarding_completed")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        logger.warn("Profile onboarding check failed in proxy; failing open", {
          pathname,
          error: profileError,
        });
        onboardingCompleted = null;
      } else {
        onboardingCompleted = Boolean(profile?.onboarding_completed);
      }
    } catch (error) {
      logger.warn("Profile onboarding lookup threw in proxy; failing open", {
        pathname,
        error,
      });
      onboardingCompleted = null;
    }
  }

  const redirectTarget = resolveAuthRouteRedirect({
    pathname,
    search,
    user,
    onboardingCompleted,
  });

  if (redirectTarget && redirectTarget !== `${pathname}${search}`) {
    const redirectUrl = new URL(redirectTarget, request.url);
    return applyPendingToResponse(NextResponse.redirect(redirectUrl));
  }

  return response;
}

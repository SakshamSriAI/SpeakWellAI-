import "server-only";

import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import {
  createRouteHandlerSupabaseClient,
  type RouteHandlerSupabaseContext,
} from "@/lib/supabase/server";
import {
  AuthenticationError,
  ConfigurationError,
  ERROR_CODES,
  ExternalServiceError,
} from "@/lib/utils/errors";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

export interface AuthenticatedRouteContext {
  context: RouteHandlerSupabaseContext;
  userId: string;
  isAnonymous: boolean;
}

/**
 * Verifies Supabase public config and authenticates the current guest/registered user.
 */
export async function requireAuthenticatedRouteUser(
  request: NextRequest,
  unauthenticatedMessage: string,
): Promise<{ result?: AuthenticatedRouteContext; context?: RouteHandlerSupabaseContext; error?: unknown }> {
  let context: RouteHandlerSupabaseContext | undefined;
  try {
    if (!hasPublicSupabaseEnv()) {
      throw new ConfigurationError(
        "Authentication configuration is incomplete or invalid.",
      );
    }

    context = await createRouteHandlerSupabaseClient(request);

    let authResult: Awaited<ReturnType<typeof context.supabase.auth.getUser>>;
    try {
      authResult = await context.supabase.auth.getUser();
    } catch (error) {
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Authentication service is temporarily unavailable.",
        503,
        { cause: error },
      );
    }

    if (authResult.error) {
      if (isAuthRetryableFetchError(authResult.error)) {
        throw new ExternalServiceError(
          ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
          "Authentication service is temporarily unavailable.",
          503,
          { cause: authResult.error },
        );
      }

      if (context.hasAuthCookies) {
        try {
          await context.supabase.auth.signOut({ scope: "local" });
        } catch {
          // Best-effort cleanup of stale cookies
        }
        throw new AuthenticationError(
          ERROR_CODES.SESSION_EXPIRED,
          "Your session has expired or is invalid. Please initialize a new session.",
          401,
          { cause: authResult.error },
        );
      }

      throw new AuthenticationError(
        ERROR_CODES.UNAUTHENTICATED,
        unauthenticatedMessage,
        401,
        { cause: authResult.error },
      );
    }

    const user = authResult.data.user;
    if (!user) {
      throw new AuthenticationError(
        context.hasAuthCookies
          ? ERROR_CODES.SESSION_EXPIRED
          : ERROR_CODES.UNAUTHENTICATED,
        context.hasAuthCookies
          ? "Your session has expired or is invalid. Please initialize a new session."
          : unauthenticatedMessage,
        401,
      );
    }

    return {
      result: { context, userId: user.id, isAnonymous: Boolean(user.is_anonymous) },
      context,
    };
  } catch (error) {
    return { context, error };
  }
}

export async function requireAuthenticatedRouteContext(
  request: NextRequest,
  unauthenticatedMessage = "Authentication is required.",
): Promise<{
  context: RouteHandlerSupabaseContext;
  user: { id: string; isAnonymous: boolean };
}> {
  const outcome = await requireAuthenticatedRouteUser(request, unauthenticatedMessage);
  if (outcome.error) {
    throw outcome.error;
  }
  if (!outcome.result) {
    throw new AuthenticationError(
      ERROR_CODES.UNAUTHENTICATED,
      unauthenticatedMessage,
      401,
    );
  }
  return {
    context: outcome.result.context,
    user: {
      id: outcome.result.userId,
      isAnonymous: outcome.result.isAnonymous,
    },
  };
}

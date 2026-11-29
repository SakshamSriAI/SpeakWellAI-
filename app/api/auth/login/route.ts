import type { NextRequest } from "next/server";
import {
  createRouteHandlerSupabaseClient,
  type RouteHandlerSupabaseContext,
} from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import {
  AppError,
  AuthenticationError,
  ConfigurationError,
  ERROR_CODES,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { loginBodySchema } from "@/lib/validations/auth";
import { parseJsonBody } from "@/lib/validations/common";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

const LOGIN_RATE_LIMIT = {
  keyPrefix: "api:auth:login",
  limit: 15,
  windowMs: 60_000,
} as const;

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, LOGIN_RATE_LIMIT).headers;

    if (!hasPublicSupabaseEnv()) {
      throw new ConfigurationError(
        "Authentication configuration is incomplete or invalid.",
      );
    }

    const body = await parseJsonBody(request, loginBodySchema);
    context = await createRouteHandlerSupabaseClient(request);

    const { data, error } = await context.supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    if (error || !data.user) {
      const msg = error?.message.toLowerCase() ?? "";
      if (msg.includes("confirm")) {
        throw new AuthenticationError(
          ERROR_CODES.AUTH_FAILED,
          "Please confirm your email address before logging in.",
          401,
          { cause: error },
        );
      }
      if (error?.status === 429) {
        throw new AppError(
          ERROR_CODES.RATE_LIMITED,
          "Too many login attempts. Please wait a moment and try again.",
          429,
          { cause: error },
        );
      }
      throw new AuthenticationError(
        ERROR_CODES.AUTH_FAILED,
        "Invalid email or password.",
        401,
        { cause: error },
      );
    }

    const rawDisplayName = data.user.user_metadata?.display_name;
    const response = successResponse(
      {
        user: {
          id: data.user.id,
          isAnonymous: Boolean(data.user.is_anonymous),
          email: data.user.email ?? body.email,
          displayName:
            typeof rawDisplayName === "string" && rawDisplayName.trim().length > 0
              ? rawDisplayName.trim()
              : null,
        },
      },
      { status: 200, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Login failed due to missing Supabase configuration", {
        route: "/api/auth/login",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/auth/login",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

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
import { AppError, ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { forgotPasswordBodySchema } from "@/lib/validations/auth";
import { parseJsonBody } from "@/lib/validations/common";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

const FORGOT_PASSWORD_RATE_LIMIT = {
  keyPrefix: "api:auth:forgot-password",
  limit: 10,
  windowMs: 60_000,
} as const;

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      FORGOT_PASSWORD_RATE_LIMIT,
    ).headers;

    if (!hasPublicSupabaseEnv()) {
      throw new ConfigurationError(
        "Authentication configuration is incomplete or invalid.",
      );
    }

    const body = await parseJsonBody(request, forgotPasswordBodySchema);
    context = await createRouteHandlerSupabaseClient(request);

    const origin = request.nextUrl.origin;
    const { error } = await context.supabase.auth.resetPasswordForEmail(
      body.email,
      {
        redirectTo: `${origin}/auth/callback?next=%2Freset-password`,
      },
    );

    if (error) {
      if (error.status === 429) {
        throw new AppError(
          ERROR_CODES.RATE_LIMITED,
          "Too many password reset requests. Please wait a moment and try again.",
          429,
          { cause: error },
        );
      }
      logger.warn("Supabase resetPasswordForEmail returned non-fatal error", {
        route: "/api/auth/forgot-password",
        requestId: sanitizeRequestId(requestId),
        error,
      });
    }

    const response = successResponse(
      { sent: true },
      { status: 200, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Forgot password failed due to missing Supabase configuration", {
        route: "/api/auth/forgot-password",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/auth/forgot-password",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

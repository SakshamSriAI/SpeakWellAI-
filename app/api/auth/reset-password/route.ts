import type { NextRequest } from "next/server";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { AppError, ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";
import { resetPasswordBodySchema } from "@/lib/validations/auth";
import { parseJsonBody } from "@/lib/validations/common";

const RESET_PASSWORD_RATE_LIMIT = {
  keyPrefix: "api:auth:reset-password",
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
      RESET_PASSWORD_RATE_LIMIT,
    ).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Your password reset link has expired or is invalid. Please request a new one.",
    );
    context = auth.context;

    if (auth.user.isAnonymous) {
      throw new AppError(
        ERROR_CODES.AUTH_FAILED,
        "Guest accounts cannot reset a password. Please create an account first.",
        403,
      );
    }

    const body = await parseJsonBody(request, resetPasswordBodySchema);
    const { error } = await context.supabase.auth.updateUser({
      password: body.password,
    });

    if (error) {
      throw new AppError(
        ERROR_CODES.AUTH_FAILED,
        "Unable to update your password. Please request a new reset link and try again.",
        400,
        { cause: error },
      );
    }

    const response = successResponse(
      { updated: true },
      { status: 200, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Reset password failed due to missing Supabase configuration", {
        route: "/api/auth/reset-password",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/auth/reset-password",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

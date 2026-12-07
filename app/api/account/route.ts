import type { NextRequest } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import {
  ConfigurationError,
  ERROR_CODES,
  ExternalServiceError,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";
import { deleteAccountBodySchema } from "@/lib/validations/auth";
import { parseJsonBody } from "@/lib/validations/common";

const ACCOUNT_DELETE_RATE_LIMIT = {
  keyPrefix: "api:account:delete",
  limit: 5,
  windowMs: 60_000,
} as const;

export async function DELETE(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      ACCOUNT_DELETE_RATE_LIMIT,
    ).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Authentication is required to delete your account.",
    );
    context = auth.context;

    await parseJsonBody(request, deleteAccountBodySchema);

    const adminSupabase = createAdminSupabaseClient();
    const { error: deleteError } = await adminSupabase.auth.admin.deleteUser(
      auth.user.id,
    );

    if (deleteError) {
      logger.error("Failed to delete user account via Supabase Admin", {
        route: "/api/account",
        requestId: sanitizeRequestId(requestId),
        userId: auth.user.id,
        error: deleteError,
      });
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Unable to delete your account right now. Please try again.",
        502,
        { cause: deleteError },
      );
    }

    try {
      await context.supabase.auth.signOut({ scope: "local" });
    } catch (signOutError) {
      logger.warn("Account deleted but local session signOut failed", {
        route: "/api/account",
        requestId: sanitizeRequestId(requestId),
        userId: auth.user.id,
        error: signOutError,
      });
    }

    logger.info("User account deleted permanently", {
      route: "/api/account",
      requestId: sanitizeRequestId(requestId),
      userId: auth.user.id,
    });

    const response = successResponse(
      { deleted: true },
      { status: 200, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Account deletion failed due to missing configuration", {
        route: "/api/account",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/account",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

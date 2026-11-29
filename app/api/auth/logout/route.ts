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
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

const LOGOUT_RATE_LIMIT = {
  keyPrefix: "api:auth:logout",
  limit: 30,
  windowMs: 60_000,
} as const;

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, LOGOUT_RATE_LIMIT).headers;

    if (!hasPublicSupabaseEnv()) {
      throw new ConfigurationError(
        "Authentication configuration is incomplete or invalid.",
      );
    }

    context = await createRouteHandlerSupabaseClient(request);
    await context.supabase.auth.signOut({ scope: "local" });

    const response = successResponse(
      { loggedOut: true },
      { status: 200, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Logout failed due to missing Supabase configuration", {
        route: "/api/auth/logout",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/auth/logout",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

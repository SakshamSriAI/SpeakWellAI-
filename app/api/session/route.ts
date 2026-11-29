import type { NextRequest } from "next/server";
import {
  getCurrentSessionStatus,
  initializeGuestSession,
} from "@/lib/services/session.service";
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
import { parseJsonBody } from "@/lib/validations/common";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import {
  extractBearerToken,
  initializeSessionBodySchema,
} from "@/lib/validations/session";

const SESSION_READ_RATE_LIMIT = {
  keyPrefix: "api:session:get",
  limit: 60,
  windowMs: 60_000,
} as const;

const SESSION_INIT_RATE_LIMIT = {
  keyPrefix: "api:session:post",
  limit: 20,
  windowMs: 60_000,
} as const;

function ensurePublicSupabaseConfigured(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSION_READ_RATE_LIMIT).headers;
    ensurePublicSupabaseConfigured();
    const bearerToken = extractBearerToken(request.headers.get("authorization"));
    context = await createRouteHandlerSupabaseClient(request);

    const sessionData = await getCurrentSessionStatus({
      supabase: context.supabase,
      hasAuthCookies: context.hasAuthCookies,
      bearerToken,
    });

    const response = successResponse(sessionData, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Session status check failed due to missing Supabase configuration", {
        route: "/api/session",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/session",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSION_INIT_RATE_LIMIT).headers;
    await parseJsonBody(request, initializeSessionBodySchema, {
      allowEmpty: true,
    });

    ensurePublicSupabaseConfigured();
    context = await createRouteHandlerSupabaseClient(request);

    const result = await initializeGuestSession({
      supabase: context.supabase,
      hasAuthCookies: context.hasAuthCookies,
    });

    const response = successResponse(result, {
      status: result.created ? 201 : 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Session initialization failed due to missing Supabase configuration", {
        route: "/api/session",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/session",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

import type { NextRequest } from "next/server";
import {
  listUserPracticeSessionHistory,
  startPracticeSession,
} from "@/lib/services/practice.service";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";
import { parseJsonBody } from "@/lib/validations/common";
import { createPracticeSessionBodySchema } from "@/lib/validations/practice";
import type { PracticeSessionHistoryData } from "@/types/api";

const SESSIONS_GET_RATE_LIMIT = {
  keyPrefix: "api:practice:sessions:get",
  limit: 60,
  windowMs: 60_000,
} as const;

const SESSIONS_POST_RATE_LIMIT = {
  keyPrefix: "api:practice:sessions:post",
  limit: 30,
  windowMs: 60_000,
} as const;

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;
  let authContext: Awaited<ReturnType<typeof requireAuthenticatedRouteUser>>["context"];

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSIONS_GET_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to view practice sessions.",
    );
    authContext = auth.context;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const url = new URL(request.url);
    const rawQuery: Record<string, string> = {};
    for (const key of ["status", "category", "limit"]) {
      const value = url.searchParams.get(key);
      if (value !== null && value.trim().length > 0) {
        rawQuery[key] = value.trim();
      }
    }

    const sessions = await listUserPracticeSessionHistory(
      auth.result.context.supabase,
      auth.result.userId,
      rawQuery,
    );

    const payload: PracticeSessionHistoryData = {
      sessions,
      count: sessions.length,
    };

    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice sessions list failed due to missing configuration", {
        route: "/api/practice/sessions",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/sessions",
      requestId,
      headers: rateLimitHeaders,
    });
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;
  let authContext: Awaited<ReturnType<typeof requireAuthenticatedRouteUser>>["context"];

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSIONS_POST_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to create a practice session.",
    );
    authContext = auth.context;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const rawBody = await parseJsonBody(request, createPracticeSessionBodySchema);

    const data = await startPracticeSession(
      auth.result.context.supabase,
      auth.result.userId,
      rawBody,
    );

    const response = successResponse(data, {
      status: 201,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice session creation failed due to missing configuration", {
        route: "/api/practice/sessions",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/sessions",
      requestId,
      headers: rateLimitHeaders,
    });
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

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
import { AppError, ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";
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

  const auth = await requireAuthenticatedRouteUser(
    request,
    "Authentication is required to view practice sessions.",
  );

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSIONS_GET_RATE_LIMIT).headers;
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
    return auth.context ? auth.context.applyToResponse(response) : response;
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;

  const auth = await requireAuthenticatedRouteUser(
    request,
    "Authentication is required to create a practice session.",
  );

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSIONS_POST_RATE_LIMIT).headers;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch (error) {
      throw new AppError(
        ERROR_CODES.INVALID_JSON,
        "Request body must be valid JSON.",
        400,
        { cause: error },
      );
    }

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
    return auth.context ? auth.context.applyToResponse(response) : response;
  }
}

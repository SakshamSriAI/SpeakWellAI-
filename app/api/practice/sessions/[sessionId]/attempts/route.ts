import type { NextRequest } from "next/server";
import { createNextPracticeAttempt } from "@/lib/services/practice.service";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { AppError, ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";
import type { CreatePracticeAttemptData } from "@/types/api";

const ATTEMPT_CREATE_RATE_LIMIT = {
  keyPrefix: "api:practice:attempts:post",
  limit: 30,
  windowMs: 60_000,
} as const;

export async function POST(
  request: NextRequest,
  routeContext: { params: Promise<{ sessionId: string }> },
) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;

  const auth = await requireAuthenticatedRouteUser(
    request,
    "Authentication is required to create a practice attempt.",
  );

  try {
    rateLimitHeaders = enforceRateLimit(request, ATTEMPT_CREATE_RATE_LIMIT).headers;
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

    if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "Request body must be a JSON object.",
        400,
      );
    }

    const { sessionId } = await routeContext.params;
    const bodyObj = rawBody as Record<string, unknown>;
    if (bodyObj.sessionId !== undefined && bodyObj.sessionId !== sessionId) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "sessionId in body does not match route parameter.",
        400,
      );
    }

    const attempt = await createNextPracticeAttempt(
      auth.result.context.supabase,
      auth.result.userId,
      {
        ...bodyObj,
        sessionId,
      },
    );

    const payload: CreatePracticeAttemptData = { attempt };
    const response = successResponse(payload, {
      status: 201,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice attempt creation failed due to missing configuration", {
        route: "/api/practice/sessions/[sessionId]/attempts",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/sessions/[sessionId]/attempts",
      requestId,
      headers: rateLimitHeaders,
    });
    return auth.context ? auth.context.applyToResponse(response) : response;
  }
}

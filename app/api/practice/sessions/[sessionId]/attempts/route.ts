import type { NextRequest } from "next/server";
import { z } from "zod";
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
import { parseJsonBody } from "@/lib/validations/common";
import type { CreatePracticeAttemptData } from "@/types/api";

const ATTEMPT_CREATE_RATE_LIMIT = {
  keyPrefix: "api:practice:session-attempts:post",
  limit: 30,
  windowMs: 60_000,
} as const;

export async function POST(
  request: NextRequest,
  routeContext: { params: Promise<{ sessionId: string }> },
) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;
  let authContext: Awaited<ReturnType<typeof requireAuthenticatedRouteUser>>["context"];

  try {
    rateLimitHeaders = enforceRateLimit(request, ATTEMPT_CREATE_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to create a practice attempt.",
    );
    authContext = auth.context;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const bodyObj = await parseJsonBody(
      request,
      z.record(z.string(), z.unknown()),
    );

    const { sessionId } = await routeContext.params;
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
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

import type { NextRequest } from "next/server";
import { completePracticeSession } from "@/lib/services/practice.service";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";
import type { CompletePracticeSessionData } from "@/types/api";

const SESSION_COMPLETE_RATE_LIMIT = {
  keyPrefix: "api:practice:sessions:complete",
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
    rateLimitHeaders = enforceRateLimit(request, SESSION_COMPLETE_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to complete a practice session.",
    );
    authContext = auth.context;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const { sessionId } = await routeContext.params;
    const session = await completePracticeSession(
      auth.result.context.supabase,
      auth.result.userId,
      sessionId,
    );

    const payload: CompletePracticeSessionData = { session };
    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice session completion failed due to missing configuration", {
        route: "/api/practice/sessions/[sessionId]/complete",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/sessions/[sessionId]/complete",
      requestId,
      headers: rateLimitHeaders,
    });
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

import type { NextRequest } from "next/server";
import { getOwnedPracticeSessionDetail } from "@/lib/services/practice.service";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";

const SESSION_DETAIL_RATE_LIMIT = {
  keyPrefix: "api:practice:sessions:detail",
  limit: 60,
  windowMs: 60_000,
} as const;

export async function GET(
  request: NextRequest,
  routeContext: { params: Promise<{ sessionId: string }> },
) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;
  let authContext: Awaited<ReturnType<typeof requireAuthenticatedRouteUser>>["context"];

  try {
    rateLimitHeaders = enforceRateLimit(request, SESSION_DETAIL_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to view practice session details.",
    );
    authContext = auth.context;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const { sessionId } = await routeContext.params;
    const detail = await getOwnedPracticeSessionDetail(
      auth.result.context.supabase,
      auth.result.userId,
      sessionId,
    );

    const response = successResponse(detail, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice session detail failed due to missing configuration", {
        route: "/api/practice/sessions/[sessionId]",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/sessions/[sessionId]",
      requestId,
      headers: rateLimitHeaders,
    });
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

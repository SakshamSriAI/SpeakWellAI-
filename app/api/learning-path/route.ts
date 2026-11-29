import type { NextRequest } from "next/server";
import { getUserLearningPath } from "@/lib/services/learning-path.service";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";

const LEARNING_PATH_GET_RATE_LIMIT = {
  keyPrefix: "api:learning-path:get",
  limit: 60,
  windowMs: 60_000,
} as const;

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      LEARNING_PATH_GET_RATE_LIMIT,
    ).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Please start a guest session or sign in to view your learning path.",
    );
    context = auth.context;

    const learningPath = await getUserLearningPath(
      context.supabase,
      auth.user.id,
    );

    logger.info("Personal learning path loaded", {
      route: "/api/learning-path",
      requestId: sanitizeRequestId(requestId),
      userId: auth.user.id,
      evidenceCount: learningPath.profile.evidenceCount,
      confidenceLevel: learningPath.profile.confidenceLevel,
    });

    return successResponse(learningPath, {
      status: 200,
      headers: {
        ...context.getResponseHeaders(),
        ...rateLimitHeaders,
      },
    });
  } catch (error) {
    return handleApiError(error, {
      route: "/api/learning-path",
      requestId,
      headers: {
        ...(context?.getResponseHeaders() ?? {}),
        ...(rateLimitHeaders ?? {}),
      },
    });
  }
}

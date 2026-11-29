import type { NextRequest } from "next/server";
import { getUserProgressDashboard } from "@/lib/services/progress.service";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ValidationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";

const PROGRESS_GET_RATE_LIMIT = {
  keyPrefix: "api:progress:get",
  limit: 60,
  windowMs: 60_000,
} as const;

function parseTzOffset(raw: string | null): number {
  if (raw === null || raw.trim() === "") {
    return 0;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < -840 || parsed > 840) {
    throw new ValidationError(
      "tzOffset must be an integer between -840 and 840.",
    );
  }
  return parsed;
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, PROGRESS_GET_RATE_LIMIT).headers;
    const tzOffsetMinutes = parseTzOffset(
      request.nextUrl.searchParams.get("tzOffset"),
    );

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Please start a guest session or sign in to view your progress.",
    );
    context = auth.context;

    const progress = await getUserProgressDashboard(
      context.supabase,
      auth.user.id,
      { tzOffsetMinutes },
    );

    logger.info("Progress dashboard loaded", {
      route: "/api/progress",
      requestId: sanitizeRequestId(requestId),
      userId: auth.user.id,
      totalCompletedSessions: progress.summary.totalCompletedSessions,
    });

    return successResponse(progress, {
      status: 200,
      headers: {
        ...context.getResponseHeaders(),
        ...rateLimitHeaders,
      },
    });
  } catch (error) {
    return handleApiError(error, {
      route: "/api/progress",
      requestId,
      headers: {
        ...(context?.getResponseHeaders() ?? {}),
        ...(rateLimitHeaders ?? {}),
      },
    });
  }
}

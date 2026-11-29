import type { NextRequest } from "next/server";
import { checkHealth } from "@/lib/services/health.service";
import { handleApiError, successResponse } from "@/lib/utils/api-response";
import { enforceRateLimit } from "@/lib/utils/rate-limit";

const HEALTH_RATE_LIMIT_POLICY = {
  keyPrefix: "api:health:get",
  limit: 60,
  windowMs: 60_000,
} as const;

export async function GET(request: NextRequest) {
  // Reading request headers opts out of static prerendering under Cache Components
  // so every /api/health request reflects live backend and database state.
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, HEALTH_RATE_LIMIT_POLICY).headers;
    const health = await checkHealth();
    return successResponse(health, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        ...rateLimitHeaders,
      },
    });
  } catch (error) {
    return handleApiError(error, {
      route: "/api/health",
      requestId,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        ...rateLimitHeaders,
      },
    });
  }
}

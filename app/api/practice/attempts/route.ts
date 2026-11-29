import type { NextRequest } from "next/server";
import { createNextPracticeAttempt } from "@/lib/services/practice.service";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";
import { parseJsonBody } from "@/lib/validations/common";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import { createPracticeAttemptBodySchema } from "@/lib/validations/practice";
import type { CreatePracticeAttemptData } from "@/types/api";

const ATTEMPTS_POST_RATE_LIMIT = {
  keyPrefix: "api:practice:attempts:post",
  limit: 30,
  windowMs: 60_000,
} as const;

function ensurePublicSupabaseConfigured(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, ATTEMPTS_POST_RATE_LIMIT).headers;
    ensurePublicSupabaseConfigured();

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Authentication is required to create a practice attempt.",
    );
    context = auth.context;

    const body = await parseJsonBody(request, createPracticeAttemptBodySchema);
    const attempt = await createNextPracticeAttempt(context.supabase, auth.user.id, body);

    const payload: CreatePracticeAttemptData = { attempt };

    const response = successResponse(payload, {
      status: 201,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice attempt creation failed due to missing configuration", {
        route: "/api/practice/attempts",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/attempts",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

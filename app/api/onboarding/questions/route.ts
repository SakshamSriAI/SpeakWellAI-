import type { NextRequest } from "next/server";
import {
  generateOnboardingFollowupQuestions,
  onboardingQuestionsRequestSchema,
} from "@/lib/services/onboarding-gemini.service";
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

export const maxDuration = 30;

const ONBOARDING_QUESTIONS_RATE_LIMIT = {
  keyPrefix: "api:onboarding:questions:post",
  limit: 10,
  windowMs: 60_000,
} as const;

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      ONBOARDING_QUESTIONS_RATE_LIMIT,
    ).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Authentication is required to personalize your onboarding.",
    );
    context = auth.context;

    const body = await parseJsonBody(request, onboardingQuestionsRequestSchema);
    const result = await generateOnboardingFollowupQuestions(body);

    const response = successResponse(result, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Onboarding questions failed due to missing configuration", {
        route: "/api/onboarding/questions",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/onboarding/questions",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

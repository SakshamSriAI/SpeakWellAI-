import type { NextRequest } from "next/server";
import { getOwnedPracticeSession } from "@/lib/services/practice.service";
import { generateSemanticCoachingWithGemini } from "@/lib/services/semantic-coaching-gemini.service";
import type { RouteHandlerSupabaseContext } from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteContext } from "@/lib/utils/route-auth";
import { parseJsonBody } from "@/lib/validations/common";
import { getGeminiEnv } from "@/lib/validations/env";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import { semanticCoachingRequestSchema } from "@/lib/validations/semantic-coaching";

export const maxDuration = 30;

const SEMANTIC_COACHING_RATE_LIMIT = {
  keyPrefix: "api:coaching:semantic:post",
  limit: 25,
  windowMs: 60_000,
} as const;

function ensureSemanticCoachingEnv(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
  getGeminiEnv();
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(
      request,
      SEMANTIC_COACHING_RATE_LIMIT,
    ).headers;
    ensureSemanticCoachingEnv();

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Please start a guest session or sign in to use live coaching.",
    );
    context = auth.context;

    const payload = await parseJsonBody(request, semanticCoachingRequestSchema);

    if (payload.sessionId) {
      await getOwnedPracticeSession(
        context.supabase,
        auth.user.id,
        payload.sessionId,
      );
    }

    const result = await generateSemanticCoachingWithGemini(payload);

    const response = successResponse(result, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    const response = handleApiError(error, {
      route: "/api/coaching/semantic",
      requestId: sanitizeRequestId(requestId),
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

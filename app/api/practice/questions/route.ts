import type { NextRequest } from "next/server";
import {
  listActiveQuestions,
  mapPracticeQuestionToItem,
} from "@/lib/services/practice.service";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import { ConfigurationError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { requireAuthenticatedRouteUser } from "@/lib/utils/route-auth";
import { validateWithSchema } from "@/lib/validations/common";
import { practiceQuestionsSearchSchema } from "@/lib/validations/practice";
import type { PracticeQuestionsData } from "@/types/api";

const QUESTIONS_RATE_LIMIT = {
  keyPrefix: "api:practice:questions:get",
  limit: 60,
  windowMs: 60_000,
} as const;

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let rateLimitHeaders: Record<string, string> | undefined;

  const auth = await requireAuthenticatedRouteUser(
    request,
    "Authentication is required to view practice questions.",
  );

  try {
    rateLimitHeaders = enforceRateLimit(request, QUESTIONS_RATE_LIMIT).headers;
    if (auth.error || !auth.result) {
      throw auth.error;
    }

    const url = new URL(request.url);
    const rawQuery: Record<string, string> = {};
    for (const key of ["category", "difficulty", "language", "limit"]) {
      const value = url.searchParams.get(key);
      if (value !== null && value.trim().length > 0) {
        rawQuery[key] = value.trim();
      }
    }

    const filters = validateWithSchema(practiceQuestionsSearchSchema, rawQuery);
    const rows = await listActiveQuestions(auth.result.context.supabase, filters);
    const questions = rows.map(mapPracticeQuestionToItem);

    const payload: PracticeQuestionsData = {
      questions,
      count: questions.length,
    };

    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return auth.result.context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Practice questions request failed due to missing configuration", {
        route: "/api/practice/questions",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/practice/questions",
      requestId,
      headers: rateLimitHeaders,
    });
    return auth.context ? auth.context.applyToResponse(response) : response;
  }
}

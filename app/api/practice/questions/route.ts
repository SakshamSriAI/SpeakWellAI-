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
  let authContext: Awaited<ReturnType<typeof requireAuthenticatedRouteUser>>["context"];

  try {
    rateLimitHeaders = enforceRateLimit(request, QUESTIONS_RATE_LIMIT).headers;
    const auth = await requireAuthenticatedRouteUser(
      request,
      "Authentication is required to view practice questions.",
    );
    authContext = auth.context;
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
    let questions = rows.map(mapPracticeQuestionToItem);

    if (!filters.category && questions.length > 1) {
      try {
        const profileQuery = auth.result.context.supabase
          ?.from?.("profiles")
          ?.select?.("preferred_category, profession, speaking_goals")
          ?.eq?.("id", auth.result.userId)
          ?.maybeSingle?.();
        const profileRes = profileQuery ? await profileQuery : null;
        const profileData = profileRes?.data as {
          preferred_category?: string | null;
          profession?: string | null;
          speaking_goals?: string[] | null;
        } | null;

        if (profileData) {
          const preferredCats = new Set<string>();
          if (profileData.preferred_category) {
            preferredCats.add(profileData.preferred_category);
          }
          const joined = `${profileData.profession ?? ""} ${(profileData.speaking_goals ?? []).join(" ")}`.toLowerCase();
          if (
            joined.includes("technical interview") ||
            joined.includes("software")
          ) {
            preferredCats.add("technical_interview");
          }
          if (
            joined.includes("hr interview") ||
            joined.includes("job seeker")
          ) {
            preferredCats.add("hr_interview");
          }
          if (
            joined.includes("workplace") ||
            joined.includes("working professional") ||
            joined.includes("business") ||
            joined.includes("freelancer")
          ) {
            preferredCats.add("workplace_communication");
          }
          if (joined.includes("viva")) {
            preferredCats.add("college_viva");
          }
          if (joined.includes("presentation")) {
            preferredCats.add("presentation");
          }
          if (
            joined.includes("everyday") ||
            joined.includes("communication") ||
            joined.includes("confidence") ||
            joined.includes("filler")
          ) {
            preferredCats.add("everyday_conversation");
          }

          if (preferredCats.size > 0) {
            questions = [
              ...questions.filter((q) => preferredCats.has(q.category)),
              ...questions.filter((q) => !preferredCats.has(q.category)),
            ];
          }
        }
      } catch {
        // Best-effort personalization: fail open if profile lookup is unavailable.
      }
    }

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
    return authContext ? authContext.applyToResponse(response) : response;
  }
}

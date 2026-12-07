import type { NextRequest } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { evaluateTranscriptWithGemini } from "@/lib/services/gemini.service";
import { sanitizeLiveInsightsSummary } from "@/lib/services/live-insights.service";
import {
  getOwnedPracticeAttempt,
  getPracticeAttemptEvaluationContext,
  getSpeakingEvaluationForAttempt,
  mapSpeakingEvaluationRowToData,
  saveAttemptLiveInsights,
  saveSpeakingEvaluation,
} from "@/lib/services/practice.service";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  createRouteHandlerSupabaseClient,
  type RouteHandlerSupabaseContext,
} from "@/lib/supabase/server";
import {
  handleApiError,
  sanitizeRequestId,
  successResponse,
} from "@/lib/utils/api-response";
import {
  AppError,
  AuthenticationError,
  ConfigurationError,
  ERROR_CODES,
  ExternalServiceError,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { parseJsonBody } from "@/lib/validations/common";
import { getAdminSupabaseEnv, getGeminiEnv } from "@/lib/validations/env";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import {
  evaluationRequestSchema,
  validateTranscriptForEvaluation,
} from "@/lib/validations/evaluation";
import type { EvaluationResultData } from "@/types/api";

export const maxDuration = 60;

const EVALUATION_RATE_LIMIT = {
  keyPrefix: "api:evaluation:post",
  limit: 10,
  windowMs: 60_000,
} as const;

function ensureEvaluationEnvConfigured(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
  getAdminSupabaseEnv();
  getGeminiEnv();
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, EVALUATION_RATE_LIMIT).headers;
    ensureEvaluationEnvConfigured();

    context = await createRouteHandlerSupabaseClient(request);

    let authResult: Awaited<ReturnType<typeof context.supabase.auth.getUser>>;
    try {
      authResult = await context.supabase.auth.getUser();
    } catch (error) {
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Authentication service is temporarily unavailable.",
        503,
        { cause: error },
      );
    }

    if (authResult.error) {
      if (isAuthRetryableFetchError(authResult.error)) {
        throw new ExternalServiceError(
          ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
          "Authentication service is temporarily unavailable.",
          503,
          { cause: authResult.error },
        );
      }

      if (context.hasAuthCookies) {
        try {
          await context.supabase.auth.signOut({ scope: "local" });
        } catch {
          // Best-effort cleanup of stale cookies
        }
        throw new AuthenticationError(
          ERROR_CODES.SESSION_EXPIRED,
          "Your session has expired or is invalid. Please initialize a new session.",
          401,
          { cause: authResult.error },
        );
      }

      throw new AuthenticationError(
        ERROR_CODES.UNAUTHENTICATED,
        "Authentication is required to evaluate a speaking attempt.",
        401,
        { cause: authResult.error },
      );
    }

    const user = authResult.data.user;
    if (!user) {
      throw new AuthenticationError(
        context.hasAuthCookies ? ERROR_CODES.SESSION_EXPIRED : ERROR_CODES.UNAUTHENTICATED,
        context.hasAuthCookies
          ? "Your session has expired or is invalid. Please initialize a new session."
          : "Authentication is required to evaluate a speaking attempt.",
        401,
      );
    }

    const { attemptId, liveInsights: rawLiveInsights } = await parseJsonBody(
      request,
      evaluationRequestSchema,
    );

    // Verify ownership via RLS-enforced user client before any evaluation or admin write.
    const attempt = await getOwnedPracticeAttempt(context.supabase, user.id, attemptId);

    const existingEvaluation = await getSpeakingEvaluationForAttempt(
      context.supabase,
      user.id,
      attemptId,
    );
    if (existingEvaluation) {
      throw new AppError(
        ERROR_CODES.EVALUATION_ALREADY_EXISTS,
        "This practice attempt has already been evaluated.",
        409,
      );
    }

    const transcript = validateTranscriptForEvaluation(attempt.transcript);
    const persistedInsights = sanitizeLiveInsightsSummary(attempt.live_insights);
    const incomingInsights = sanitizeLiveInsightsSummary(rawLiveInsights);
    const resolvedLiveInsights = persistedInsights ?? incomingInsights;
    const adminSupabase = createAdminSupabaseClient();

    // Persist validated live insights via service_role after RLS ownership verification
    // and transcript validation so invalid attempts are never mutated.
    if (!persistedInsights && incomingInsights) {
      await saveAttemptLiveInsights(
        adminSupabase,
        user.id,
        attempt.id,
        incomingInsights as unknown as Record<string, unknown>,
      );
    }
    const attemptContext = await getPracticeAttemptEvaluationContext(
      context.supabase,
      user.id,
      attempt,
    );

    let speakerContext:
      | {
          profession?: string | null;
          speakingGoals?: string[];
          communicationChallenges?: string[];
        }
      | undefined;
    try {
      const profileQuery = context.supabase
        ?.from?.("profiles")
        ?.select?.(
          "profession, custom_profession, speaking_goals, communication_challenges",
        )
        ?.eq?.("id", user.id)
        ?.maybeSingle?.();
      const profileRes = profileQuery ? await profileQuery : null;
      const profileData = profileRes?.data as {
        profession?: string | null;
        custom_profession?: string | null;
        speaking_goals?: string[] | null;
        communication_challenges?: string[] | null;
      } | null;

      if (profileData) {
        const professionLabel =
          profileData.profession === "Other" && profileData.custom_profession
            ? profileData.custom_profession
            : profileData.profession ?? null;
        speakerContext = {
          profession: professionLabel,
          speakingGoals: profileData.speaking_goals ?? [],
          communicationChallenges: profileData.communication_challenges ?? [],
        };
      }
    } catch {
      // Best-effort personalization: fail open if profile lookup is unavailable.
    }

    const evaluationOutput = await evaluateTranscriptWithGemini({
      transcript,
      promptText: attempt.prompt_text,
      category: attemptContext.category,
      difficulty: attemptContext.difficulty,
      languageMode: attemptContext.languageMode,
      detectedLanguage: attempt.transcript_language,
      durationSeconds: attempt.duration_seconds,
      liveInsights: resolvedLiveInsights,
      speakerContext,
    });

    const savedRow = await saveSpeakingEvaluation(adminSupabase, user.id, {
      attempt_id: attempt.id,
      overall_score: evaluationOutput.overall_score,
      confidence_score: evaluationOutput.confidence_score,
      clarity_score: evaluationOutput.clarity_score,
      grammar_score: evaluationOutput.grammar_score,
      fluency_score: evaluationOutput.fluency_score,
      vocabulary_score: evaluationOutput.vocabulary_score,
      feedback_summary: evaluationOutput.feedback_summary,
      strengths: evaluationOutput.strengths,
      improvement_suggestions: evaluationOutput.suggestions,
      improved_example_response: evaluationOutput.improved_response,
    });

    const payload: EvaluationResultData = {
      attemptId: attempt.id,
      evaluation: mapSpeakingEvaluationRowToData(savedRow),
    };

    const response = successResponse(payload, {
      status: 201,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Evaluation request failed due to missing configuration", {
        route: "/api/evaluation",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/evaluation",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

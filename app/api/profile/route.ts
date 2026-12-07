import type { NextRequest } from "next/server";
import { getOrCreateProfile, updateOwnProfile } from "@/lib/services/practice.service";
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
import { profileUpdateSchema } from "@/lib/validations/database";
import type { ProfileRow } from "@/types/database";
import type { UserProfileData } from "@/types/api";

const PROFILE_GET_RATE_LIMIT = {
  keyPrefix: "api:profile:get",
  limit: 60,
  windowMs: 60_000,
} as const;

const PROFILE_PATCH_RATE_LIMIT = {
  keyPrefix: "api:profile:patch",
  limit: 20,
  windowMs: 60_000,
} as const;

function mapProfileData(
  row: ProfileRow,
  user: { email?: string | null; is_anonymous?: boolean; user_metadata?: Record<string, unknown> },
): UserProfileData {
  const metaName = user.user_metadata?.display_name;
  const fallbackName =
    typeof metaName === "string" && metaName.trim().length > 0
      ? metaName.trim()
      : null;

  return {
    id: row.id,
    email: user.email && user.email.trim().length > 0 ? user.email : null,
    isAnonymous: Boolean(user.is_anonymous),
    displayName: row.display_name ?? fallbackName,
    preferredLanguage: row.preferred_language,
    preferredDifficulty: row.preferred_difficulty ?? "beginner",
    preferredCategory: row.preferred_category ?? null,
    englishProficiencyLevel: row.english_proficiency_level ?? null,
    speakingGoals: Array.isArray(row.speaking_goals) ? row.speaking_goals : [],
    onboardingCompleted: Boolean(row.onboarding_completed),
    profession: row.profession ?? null,
    customProfession: row.custom_profession ?? null,
    onboardingFollowupQa: Array.isArray(row.onboarding_followup_qa)
      ? row.onboarding_followup_qa
      : [],
    communicationChallenges: Array.isArray(row.communication_challenges)
      ? row.communication_challenges
      : [],
    personalizedSummary: row.personalized_summary ?? null,
    tutorialCompleted: Boolean(row.tutorial_completed),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, PROFILE_GET_RATE_LIMIT).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Authentication is required to view your profile.",
    );
    context = auth.context;

    const [{ data: userResult }, profileRow] = await Promise.all([
      context.supabase.auth.getUser(),
      getOrCreateProfile(context.supabase, auth.user.id),
    ]);

    const authUser = userResult.user ?? { is_anonymous: true };
    const payload = mapProfileData(profileRow, authUser);

    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Profile GET failed due to missing configuration", {
        route: "/api/profile",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/profile",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

export async function PATCH(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, PROFILE_PATCH_RATE_LIMIT).headers;

    const auth = await requireAuthenticatedRouteContext(
      request,
      "Authentication is required to update your profile.",
    );
    context = auth.context;

    const updates = await parseJsonBody(request, profileUpdateSchema);
    await getOrCreateProfile(context.supabase, auth.user.id);
    const updatedRow = await updateOwnProfile(context.supabase, auth.user.id, updates);

    if (updates.display_name !== undefined) {
      try {
        await context.supabase.auth.updateUser({
          data: { display_name: updates.display_name ?? "" },
        });
      } catch {
        // Non-fatal: profile table is authoritative
      }
    }

    const { data: userResult } = await context.supabase.auth.getUser();
    const authUser = userResult.user ?? { is_anonymous: false };
    const payload = mapProfileData(updatedRow, authUser);

    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Profile PATCH failed due to missing configuration", {
        route: "/api/profile",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/profile",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

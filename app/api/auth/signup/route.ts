import type { NextRequest } from "next/server";
import { getOrCreateProfile, updateOwnProfile } from "@/lib/services/practice.service";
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
  ConfigurationError,
  ERROR_CODES,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { enforceRateLimit } from "@/lib/utils/rate-limit";
import { signupBodySchema } from "@/lib/validations/auth";
import { parseJsonBody } from "@/lib/validations/common";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";

const SIGNUP_RATE_LIMIT = {
  keyPrefix: "api:auth:signup",
  limit: 10,
  windowMs: 60_000,
} as const;

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, SIGNUP_RATE_LIMIT).headers;

    if (!hasPublicSupabaseEnv()) {
      throw new ConfigurationError(
        "Authentication configuration is incomplete or invalid.",
      );
    }

    const body = await parseJsonBody(request, signupBodySchema);
    context = await createRouteHandlerSupabaseClient(request);

    // Check whether the visitor already has an active anonymous guest session
    const currentUserResult = await context.supabase.auth.getUser();
    const currentUser = currentUserResult.data.user;

    if (currentUser && !currentUser.is_anonymous) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "You are already signed in to an account.",
        409,
      );
    }

    const displayName = body.name && body.name.length > 0 ? body.name : undefined;
    const emailRedirectTo = `${request.nextUrl.origin}/auth/callback?next=%2Fonboarding`;

    // Case 1: Active anonymous guest -> upgrade in-place preserving user.id and all history
    if (currentUser && currentUser.is_anonymous) {
      const { data: updateData, error: updateError } =
        await context.supabase.auth.updateUser(
          {
            email: body.email,
            password: body.password,
            ...(displayName ? { data: { display_name: displayName } } : {}),
          },
          { emailRedirectTo },
        );

      if (updateError) {
        const msg = updateError.message.toLowerCase();
        if (msg.includes("already") || msg.includes("registered")) {
          throw new AppError(
            ERROR_CODES.AUTH_FAILED,
            "An account with this email already exists. Please log in instead.",
            409,
            { cause: updateError },
          );
        }
        if (updateError.status === 429) {
          throw new AppError(
            ERROR_CODES.RATE_LIMITED,
            "Too many signup attempts. Please wait a moment and try again.",
            429,
            { cause: updateError },
          );
        }
        throw new AppError(
          ERROR_CODES.AUTH_FAILED,
          "Unable to upgrade your guest account with that email and password.",
          400,
          { cause: updateError },
        );
      }

      if (updateData.user) {
        try {
          const existingProfile = await getOrCreateProfile(
            context.supabase,
            updateData.user.id,
          );
          const profileUpdates: Record<string, unknown> = {};
          if (displayName) {
            profileUpdates.display_name = displayName;
          }
          if (
            body.preferences?.preferred_language &&
            existingProfile.preferred_language === "en-IN"
          ) {
            profileUpdates.preferred_language = body.preferences.preferred_language;
          }
          if (
            body.preferences?.preferred_difficulty &&
            (existingProfile.preferred_difficulty ?? "beginner") === "beginner"
          ) {
            profileUpdates.preferred_difficulty = body.preferences.preferred_difficulty;
          }
          if (
            body.preferences?.preferred_category &&
            !existingProfile.preferred_category
          ) {
            profileUpdates.preferred_category = body.preferences.preferred_category;
          }
          if (Object.keys(profileUpdates).length > 0) {
            await updateOwnProfile(
              context.supabase,
              updateData.user.id,
              profileUpdates,
            );
          }
        } catch {
          // Non-fatal: metadata already holds display_name
        }
      }

      const upgradedUser = updateData.user;
      const requiresEmailConfirmation = Boolean(
        upgradedUser && !upgradedUser.email_confirmed_at && upgradedUser.new_email,
      );

      const response = successResponse(
        {
          upgradedFromGuest: true,
          requiresEmailConfirmation,
          user: upgradedUser
            ? {
                id: upgradedUser.id,
                isAnonymous: Boolean(upgradedUser.is_anonymous),
                email: upgradedUser.email ?? upgradedUser.new_email ?? body.email,
                displayName: displayName ?? null,
              }
            : null,
        },
        { status: 200, headers: rateLimitHeaders },
      );
      return context.applyToResponse(response);
    }

    // Case 2: No active session -> standard email/password signup
    const { data: signUpData, error: signUpError } =
      await context.supabase.auth.signUp({
        email: body.email,
        password: body.password,
        options: {
          emailRedirectTo,
          ...(displayName ? { data: { display_name: displayName } } : {}),
        },
      });

    if (signUpError) {
      const msg = signUpError.message.toLowerCase();
      if (msg.includes("already") || msg.includes("registered")) {
        throw new AppError(
          ERROR_CODES.AUTH_FAILED,
          "An account with this email already exists. Please log in instead.",
          409,
          { cause: signUpError },
        );
      }
      if (signUpError.status === 429) {
        throw new AppError(
          ERROR_CODES.RATE_LIMITED,
          "Too many signup attempts. Please wait a moment and try again.",
          429,
          { cause: signUpError },
        );
      }
      throw new AppError(
        ERROR_CODES.AUTH_FAILED,
        "Unable to create your account. Please check your details and try again.",
        400,
        { cause: signUpError },
      );
    }

    const isNewUnconfirmedSignup = Boolean(
      signUpData.user &&
        !signUpData.session &&
        (!Array.isArray(signUpData.user.identities) ||
          signUpData.user.identities.length > 0),
    );

    if (signUpData.user && (signUpData.session || isNewUnconfirmedSignup)) {
      try {
        const profileClient = signUpData.session
          ? context.supabase
          : createAdminSupabaseClient();
        await getOrCreateProfile(profileClient, signUpData.user.id);
        const profileUpdates: Record<string, unknown> = {};
        if (displayName) {
          profileUpdates.display_name = displayName;
        }
        if (body.preferences?.preferred_language) {
          profileUpdates.preferred_language = body.preferences.preferred_language;
        }
        if (body.preferences?.preferred_difficulty) {
          profileUpdates.preferred_difficulty = body.preferences.preferred_difficulty;
        }
        if (body.preferences?.preferred_category) {
          profileUpdates.preferred_category = body.preferences.preferred_category;
        }
        if (Object.keys(profileUpdates).length > 0) {
          await updateOwnProfile(
            profileClient,
            signUpData.user.id,
            profileUpdates,
          );
        }
      } catch {
        // Non-fatal
      }
    }

    const requiresEmailConfirmation = Boolean(
      signUpData.user && !signUpData.session,
    );

    const response = successResponse(
      {
        upgradedFromGuest: false,
        requiresEmailConfirmation,
        user: signUpData.user
          ? {
              id: signUpData.user.id,
              isAnonymous: false,
              email: signUpData.user.email ?? body.email,
              displayName: displayName ?? null,
            }
          : null,
      },
      { status: 201, headers: rateLimitHeaders },
    );
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Signup failed due to missing Supabase configuration", {
        route: "/api/auth/signup",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/auth/signup",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

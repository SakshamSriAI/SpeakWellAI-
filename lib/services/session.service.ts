import "server-only";

import {
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";
import {
  AppError,
  AuthenticationError,
  ERROR_CODES,
  ExternalServiceError,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import type {
  InitializeSessionData,
  SessionStatusData,
  SessionUserSummary,
} from "@/types";
import type { Database } from "@/types/database";

const EXPIRED_OR_INVALID_AUTH_CODES = new Set([
  "session_expired",
  "session_not_found",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "bad_jwt",
  "invalid_jwt",
  "user_not_found",
  "user_banned",
]);

function mapSafeUser(user: User): SessionUserSummary {
  const isAnonymous = Boolean(user.is_anonymous);
  const provider =
    isAnonymous
      ? "anonymous"
      : typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "email";
  const rawDisplayName = user.user_metadata?.display_name;
  const displayName =
    typeof rawDisplayName === "string" && rawDisplayName.trim().length > 0
      ? rawDisplayName.trim()
      : null;

  return {
    id: user.id,
    isAnonymous,
    email: user.email && user.email.trim().length > 0 ? user.email : null,
    ...(displayName ? { displayName } : {}),
    authProvider: provider,
    createdAt: user.created_at,
  };
}

function getAuthErrorDetails(error: unknown): {
  status?: number;
  code?: string;
  message: string;
} {
  if (!error || typeof error !== "object") {
    return { message: "Unknown authentication error" };
  }

  const record = error as { status?: unknown; code?: unknown; message?: unknown };
  return {
    status: typeof record.status === "number" ? record.status : undefined,
    code: typeof record.code === "string" ? record.code : undefined,
    message: typeof record.message === "string" ? record.message : "Authentication error",
  };
}

function isSupabaseOutageError(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) {
    return true;
  }

  const { status } = getAuthErrorDetails(error);
  return status === 0 || (status !== undefined && status >= 500);
}

function isInvalidOrExpiredSessionError(error: unknown): boolean {
  const { status, code } = getAuthErrorDetails(error);
  if (code && EXPIRED_OR_INVALID_AUTH_CODES.has(code)) {
    return true;
  }
  return status === 401 || status === 403;
}

async function clearStaleLocalSession(supabase: SupabaseClient<Database>): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (error) {
    logger.warn("Failed to clear stale local session cookies", { error });
  }
}

export interface GetSessionStatusInput {
  supabase: SupabaseClient<Database>;
  hasAuthCookies: boolean;
  bearerToken: string | null;
}

/**
 * Resolves the current user or guest session via Supabase Auth without exposing tokens.
 */
export async function getCurrentSessionStatus({
  supabase,
  hasAuthCookies,
  bearerToken,
}: GetSessionStatusInput): Promise<SessionStatusData> {
  let result: Awaited<ReturnType<SupabaseClient["auth"]["getUser"]>>;

  try {
    result = bearerToken
      ? await supabase.auth.getUser(bearerToken)
      : await supabase.auth.getUser();
  } catch (error) {
    logger.error("Supabase getUser threw unexpectedly", { error });
    throw new ExternalServiceError(
      ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
      "Authentication service is temporarily unavailable.",
      503,
      { cause: error },
    );
  }

  const { data, error } = result;

  if (error) {
    if (isSupabaseOutageError(error)) {
      logger.error("Supabase Auth unavailable during session inspection", { error });
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Authentication service is temporarily unavailable.",
        503,
        { cause: error },
      );
    }

    if (
      bearerToken ||
      hasAuthCookies ||
      isInvalidOrExpiredSessionError(error) ||
      !isAuthSessionMissingError(error)
    ) {
      if (hasAuthCookies && !bearerToken) {
        await clearStaleLocalSession(supabase);
      }

      logger.warn("Expired or invalid session rejected", {
        hasAuthCookies,
        usedBearerToken: Boolean(bearerToken),
        error,
      });

      throw new AuthenticationError(
        ERROR_CODES.SESSION_EXPIRED,
        "Your session has expired or is invalid. Please initialize a new session.",
        401,
        { cause: error },
      );
    }

    return {
      authenticated: false,
      status: "unauthenticated",
      isGuest: false,
      canUpgrade: false,
      user: null,
    };
  }

  if (!data.user) {
    if (bearerToken || hasAuthCookies) {
      if (hasAuthCookies && !bearerToken) {
        await clearStaleLocalSession(supabase);
      }

      throw new AuthenticationError(
        ERROR_CODES.SESSION_EXPIRED,
        "Your session has expired or is invalid. Please initialize a new session.",
        401,
      );
    }

    return {
      authenticated: false,
      status: "unauthenticated",
      isGuest: false,
      canUpgrade: false,
      user: null,
    };
  }

  const safeUser = mapSafeUser(data.user);

  return {
    authenticated: true,
    status: safeUser.isAnonymous ? "guest" : "authenticated",
    isGuest: safeUser.isAnonymous,
    canUpgrade: safeUser.isAnonymous,
    user: safeUser,
  };
}

export interface InitializeGuestSessionInput {
  supabase: SupabaseClient<Database>;
  hasAuthCookies: boolean;
}

/**
 * Initializes a guest session via Supabase Auth anonymous sign-in.
 * Reuses an existing valid session to avoid duplicate anonymous user creation.
 */
export async function initializeGuestSession({
  supabase,
  hasAuthCookies,
}: InitializeGuestSessionInput): Promise<InitializeSessionData> {
  if (hasAuthCookies) {
    let existingResult: Awaited<ReturnType<SupabaseClient["auth"]["getUser"]>>;

    try {
      existingResult = await supabase.auth.getUser();
    } catch (error) {
      logger.error("Supabase getUser failed during session initialization", { error });
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Authentication service is temporarily unavailable.",
        503,
        { cause: error },
      );
    }

    if (existingResult.error) {
      if (isSupabaseOutageError(existingResult.error)) {
        logger.error("Supabase Auth unavailable before guest initialization", {
          error: existingResult.error,
        });
        throw new ExternalServiceError(
          ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
          "Authentication service is temporarily unavailable.",
          503,
          { cause: existingResult.error },
        );
      }

      // Existing cookies were expired/invalid; clear stale local state before issuing a fresh guest session.
      await clearStaleLocalSession(supabase);
    } else if (existingResult.data.user) {
      const existingUser = mapSafeUser(existingResult.data.user);
      return {
        created: false,
        authenticated: true,
        status: existingUser.isAnonymous ? "guest" : "authenticated",
        isGuest: existingUser.isAnonymous,
        canUpgrade: existingUser.isAnonymous,
        user: existingUser,
      };
    }
  }

  let signInResult: Awaited<ReturnType<SupabaseClient["auth"]["signInAnonymously"]>>;
  try {
    signInResult = await supabase.auth.signInAnonymously({
      options: {
        data: {
          account_tier: "guest",
          created_via: "web_guest_session",
        },
      },
    });
  } catch (error) {
    logger.error("Supabase signInAnonymously threw unexpectedly", { error });
    throw new ExternalServiceError(
      ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
      "Authentication service is temporarily unavailable.",
      503,
      { cause: error },
    );
  }

  if (signInResult.error) {
    const { code, status } = getAuthErrorDetails(signInResult.error);
    logger.error("Guest session initialization failed in Supabase Auth", {
      code,
      status,
      error: signInResult.error,
    });

    if (code === "anonymous_provider_disabled") {
      throw new AppError(
        ERROR_CODES.GUEST_AUTH_DISABLED,
        "Guest sessions are not currently enabled on the authentication provider.",
        503,
        { cause: signInResult.error },
      );
    }

    if (status === 429 || code === "over_request_rate_limit") {
      throw new AppError(
        ERROR_CODES.AUTH_FAILED,
        "Too many session initialization requests. Please try again shortly.",
        429,
        { cause: signInResult.error },
      );
    }

    if (isSupabaseOutageError(signInResult.error)) {
      throw new ExternalServiceError(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
        "Authentication service is temporarily unavailable.",
        503,
        { cause: signInResult.error },
      );
    }

    throw new AuthenticationError(
      ERROR_CODES.AUTH_FAILED,
      "Unable to initialize guest session.",
      502,
      { cause: signInResult.error },
    );
  }

  const createdUser = signInResult.data.user;
  if (!createdUser) {
    throw new ExternalServiceError(
      ERROR_CODES.AUTH_FAILED,
      "Guest session could not be established.",
      502,
    );
  }

  const safeUser = mapSafeUser(createdUser);

  return {
    created: true,
    authenticated: true,
    status: "guest",
    isGuest: safeUser.isAnonymous,
    canUpgrade: safeUser.isAnonymous,
    user: safeUser,
  };
}

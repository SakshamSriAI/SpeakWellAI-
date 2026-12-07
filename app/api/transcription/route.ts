import type { NextRequest } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { transcribeAudioWithDeepgram } from "@/lib/services/deepgram.service";
import {
  getOwnedPracticeAttempt,
  updatePracticeAttempt,
} from "@/lib/services/practice.service";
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
import { validateWithSchema } from "@/lib/validations/common";
import { getDeepgramEnv } from "@/lib/validations/env";
import { hasPublicSupabaseEnv } from "@/lib/validations/env.public";
import {
  MAX_AUDIO_UPLOAD_BYTES,
  MAX_MULTIPART_OVERHEAD_BYTES,
  normalizeAndValidateAudioMimeType,
  parseOptionalDurationField,
  transcriptionMetadataSchema,
  validateAudioSize,
} from "@/lib/validations/transcription";
import type { TranscriptionResultData } from "@/types/api";

export const maxDuration = 60;

const TRANSCRIPTION_RATE_LIMIT = {
  keyPrefix: "api:transcription:post",
  limit: 15,
  windowMs: 60_000,
} as const;

function ensureTranscriptionEnvConfigured(): void {
  if (!hasPublicSupabaseEnv()) {
    throw new ConfigurationError(
      "Authentication configuration is incomplete or invalid.",
    );
  }
  getDeepgramEnv();
}

function isMultipartFormData(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  const mime = contentType.split(";")[0]?.trim().toLowerCase();
  return mime === "multipart/form-data";
}

function isBlobLike(value: FormDataEntryValue | null): value is File {
  return (
    value !== null &&
    typeof value === "object" &&
    "arrayBuffer" in value &&
    typeof value.arrayBuffer === "function" &&
    "size" in value &&
    typeof value.size === "number"
  );
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get("x-request-id");
  let context: RouteHandlerSupabaseContext | undefined;
  let rateLimitHeaders: Record<string, string> | undefined;

  try {
    rateLimitHeaders = enforceRateLimit(request, TRANSCRIPTION_RATE_LIMIT).headers;
    ensureTranscriptionEnvConfigured();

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
        "Authentication is required to transcribe audio.",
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
          : "Authentication is required to transcribe audio.",
        401,
      );
    }

    if (!isMultipartFormData(request.headers.get("content-type"))) {
      throw new AppError(
        ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
        "Content-Type must be multipart/form-data.",
        415,
      );
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (
        Number.isFinite(contentLength) &&
        contentLength > MAX_AUDIO_UPLOAD_BYTES + MAX_MULTIPART_OVERHEAD_BYTES
      ) {
        throw new AppError(
          ERROR_CODES.PAYLOAD_TOO_LARGE,
          "Audio upload exceeds the maximum allowed size of 10 MB.",
          413,
        );
      }
    }

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch (error) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "Request body must be valid multipart/form-data.",
        400,
        { cause: error },
      );
    }

    const audioEntry = formData.get("audio");
    if (!isBlobLike(audioEntry)) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "An audio file field named 'audio' is required.",
        400,
      );
    }

    validateAudioSize(audioEntry.size);
    const mimeType = normalizeAndValidateAudioMimeType(audioEntry.type);

    const rawAttemptId = formData.get("attemptId");
    const rawLanguageMode = formData.get("languageMode");
    const durationSeconds = parseOptionalDurationField(formData.get("durationSeconds"));

    const metadata = validateWithSchema(transcriptionMetadataSchema, {
      attemptId: typeof rawAttemptId === "string" ? rawAttemptId.trim() : rawAttemptId,
      ...(typeof rawLanguageMode === "string" && rawLanguageMode.trim().length > 0
        ? { languageMode: rawLanguageMode.trim() }
        : {}),
      ...(durationSeconds !== undefined ? { durationSeconds } : {}),
    });

    // Verify ownership before invoking the external Deepgram API.
    await getOwnedPracticeAttempt(context.supabase, user.id, metadata.attemptId);

    const audioBuffer = Buffer.from(await audioEntry.arrayBuffer());
    validateAudioSize(audioBuffer.byteLength);

    const transcription = await transcribeAudioWithDeepgram({
      audioBuffer,
      mimeType,
      filename: "name" in audioEntry && typeof audioEntry.name === "string"
        ? audioEntry.name
        : "recording",
      languageMode: metadata.languageMode,
      clientDurationSeconds: metadata.durationSeconds,
    });

    const persistedDuration = Math.min(
      180,
      Math.max(0, Math.round(transcription.durationSeconds)),
    );

    await updatePracticeAttempt(context.supabase, user.id, metadata.attemptId, {
      transcript: transcription.transcript,
      duration_seconds: persistedDuration,
      transcript_language: transcription.detectedLanguage ?? metadata.languageMode,
    });

    const payload: TranscriptionResultData = {
      attemptId: metadata.attemptId,
      transcription,
    };

    const response = successResponse(payload, {
      status: 200,
      headers: rateLimitHeaders,
    });
    return context.applyToResponse(response);
  } catch (error) {
    if (error instanceof ConfigurationError) {
      logger.warn("Transcription request failed due to missing configuration", {
        route: "/api/transcription",
        requestId: sanitizeRequestId(requestId),
      });
    }

    const response = handleApiError(error, {
      route: "/api/transcription",
      requestId,
      headers: rateLimitHeaders,
    });
    return context ? context.applyToResponse(response) : response;
  }
}

import "server-only";

import {
  DeepgramClient,
  DeepgramError,
  DeepgramTimeoutError,
  type ListenV1Response,
} from "@deepgram/sdk";
import { AppError, ERROR_CODES, ExternalServiceError } from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { getDeepgramEnv } from "@/lib/validations/env";
import {
  MAX_RECORDING_DURATION_SECONDS,
  normalizeAndValidateAudioMimeType,
  validateAudioSize,
} from "@/lib/validations/transcription";
import type {
  DeepgramStreamingConfig,
  NormalizedTranscription,
  StreamingTokenData,
  TranscriptionWord,
} from "@/types/api";
import type { PreferredLanguage } from "@/types/database";

const DEEPGRAM_MODEL = "nova-3";
const DEEPGRAM_TIMEOUT_SECONDS = 30;
const LOW_CONFIDENCE_THRESHOLD = 0.55;

export interface DeepgramLanguageConfig {
  model: "nova-3";
  language: string;
  language_hint?: string[];
}

export interface TranscribeAudioInput {
  audioBuffer: Buffer;
  mimeType: string;
  filename?: string;
  languageMode: PreferredLanguage;
  clientDurationSeconds?: number;
}

export interface DeepgramServiceDependencies {
  client?: Pick<DeepgramClient, "listen">;
  timeoutSeconds?: number;
}

/**
 * Maps SpeakWellAI's supported language modes to Deepgram Nova-3 options.
 * - `en-IN`: Indian English (`language=en-IN`)
 * - `hi-IN`: Hindi (`language=hi`)
 * - `hinglish`: Nova-3 multilingual code-switching (`language=multi` + `language_hint=["en", "hi"]`)
 */
export function resolveDeepgramLanguageConfig(
  languageMode: PreferredLanguage,
): DeepgramLanguageConfig {
  switch (languageMode) {
    case "en-IN":
      return {
        model: DEEPGRAM_MODEL,
        language: "en-IN",
      };
    case "hi-IN":
      return {
        model: DEEPGRAM_MODEL,
        language: "hi",
      };
    case "hinglish":
      return {
        model: DEEPGRAM_MODEL,
        language: "multi",
        language_hint: ["en", "hi"],
      };
    default: {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "Unsupported transcription language mode.",
        400,
      );
    }
  }
}

function isStandardListenResponse(value: unknown): value is ListenV1Response {
  return (
    typeof value === "object" &&
    value !== null &&
    "results" in value &&
    "metadata" in value
  );
}

function normalizeWords(
  rawWords:
    | Array<{
        word?: string;
        start?: number;
        end?: number;
        confidence?: number;
      }>
    | undefined,
): TranscriptionWord[] {
  if (!rawWords || rawWords.length === 0) {
    return [];
  }

  const normalized: TranscriptionWord[] = [];
  for (const entry of rawWords) {
    if (
      typeof entry.word === "string" &&
      typeof entry.start === "number" &&
      typeof entry.end === "number"
    ) {
      normalized.push({
        word: entry.word,
        start: entry.start,
        end: entry.end,
        confidence: typeof entry.confidence === "number" ? entry.confidence : 0,
      });
    }
  }
  return normalized;
}

function normalizeDeepgramResponse(
  response: ListenV1Response,
  languageMode: PreferredLanguage,
  clientDurationSeconds?: number,
): NormalizedTranscription {
  const firstChannel = response.results?.channels?.[0];
  const primaryAlternative = firstChannel?.alternatives?.[0];

  const transcript = (primaryAlternative?.transcript ?? "").trim();
  const isEmptySpeech = transcript.length === 0;

  const rawConfidence = primaryAlternative?.confidence;
  const confidence =
    typeof rawConfidence === "number" && Number.isFinite(rawConfidence)
      ? rawConfidence
      : null;

  const metadataDuration = response.metadata?.duration;
  const durationSeconds =
    typeof metadataDuration === "number" && Number.isFinite(metadataDuration) && metadataDuration >= 0
      ? Number(metadataDuration.toFixed(2))
      : (clientDurationSeconds ?? 0);

  if (durationSeconds > MAX_RECORDING_DURATION_SECONDS) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      `Recording duration exceeds maximum allowed limit of ${MAX_RECORDING_DURATION_SECONDS} seconds.`,
      400,
    );
  }

  // Never silently mislabel Hindi or Hinglish as English when Deepgram doesn't report a tag.
  const detectedLanguage =
    firstChannel?.detected_language ??
    primaryAlternative?.languages?.[0] ??
    (languageMode === "hinglish" ? null : languageMode);

  const isLowConfidence =
    isEmptySpeech || (confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD);

  return {
    transcript,
    requestedLanguageMode: languageMode,
    detectedLanguage,
    durationSeconds,
    confidence,
    isEmptySpeech,
    isLowConfidence,
    words: normalizeWords(primaryAlternative?.words),
  };
}

function mapDeepgramError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (
    error instanceof DeepgramTimeoutError ||
    (error instanceof Error && error.name === "AbortError")
  ) {
    return new ExternalServiceError(
      ERROR_CODES.TRANSCRIPTION_TIMEOUT,
      "Speech transcription timed out. Please try a shorter recording.",
      504,
      { cause: error },
    );
  }

  if (error instanceof DeepgramError) {
    const status = error.statusCode;

    if (status === 401 || status === 403) {
      return new ExternalServiceError(
        ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
        "Speech transcription service authentication failed.",
        503,
        { cause: error },
      );
    }

    if (status === 400 || status === 415 || status === 422) {
      return new AppError(
        ERROR_CODES.TRANSCRIPTION_UNPROCESSABLE_AUDIO,
        "Audio could not be processed for transcription.",
        422,
        { cause: error },
      );
    }

    if (status === 429) {
      return new AppError(
        ERROR_CODES.RATE_LIMITED,
        "Transcription provider rate limit reached. Please try again shortly.",
        429,
        { cause: error },
      );
    }

    return new ExternalServiceError(
      ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
      "Speech transcription service is temporarily unavailable.",
      503,
      { cause: error },
    );
  }

  return new ExternalServiceError(
    ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
    "Speech transcription service is temporarily unavailable.",
    503,
    { cause: error },
  );
}

/**
 * Transcribes validated audio bytes using Deepgram's pre-recorded Listen v1 API.
 */
export async function transcribeAudioWithDeepgram(
  input: TranscribeAudioInput,
  deps?: DeepgramServiceDependencies,
): Promise<NormalizedTranscription> {
  validateAudioSize(input.audioBuffer.byteLength);
  const normalizedMimeType = normalizeAndValidateAudioMimeType(input.mimeType);
  const languageConfig = resolveDeepgramLanguageConfig(input.languageMode);
  const timeoutSeconds = deps?.timeoutSeconds ?? DEEPGRAM_TIMEOUT_SECONDS;

  const client =
    deps?.client ??
    new DeepgramClient({
      apiKey: getDeepgramEnv().deepgramApiKey,
    });

  try {
    const rawResponse = await client.listen.v1.media.transcribeFile(
      {
        data: input.audioBuffer,
        contentType: normalizedMimeType,
        filename: input.filename ?? "recording",
      },
      {
        model: languageConfig.model,
        language: languageConfig.language,
        ...(languageConfig.language_hint
          ? { language_hint: languageConfig.language_hint }
          : {}),
        punctuate: true,
        smart_format: true,
      },
      {
        timeoutInSeconds: timeoutSeconds,
        maxRetries: 1,
      },
    );

    if (!isStandardListenResponse(rawResponse)) {
      throw new ExternalServiceError(
        ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
        "Unexpected transcription response format.",
        502,
      );
    }

    return normalizeDeepgramResponse(
      rawResponse,
      input.languageMode,
      input.clientDurationSeconds,
    );
  } catch (error) {
    const mapped = mapDeepgramError(error);
    logger.error("Deepgram transcription failed", {
      code: mapped.code,
      statusCode: mapped.statusCode,
      languageMode: input.languageMode,
      mimeType: normalizedMimeType,
      byteLength: input.audioBuffer.byteLength,
      error,
    });
    throw mapped;
  }
}

const DEEPGRAM_STREAMING_WS_URL = "wss://api.deepgram.com/v1/listen";
const DEEPGRAM_TOKEN_TTL_SECONDS = 30;
const DEEPGRAM_TOKEN_TIMEOUT_SECONDS = 10;

export interface DeepgramStreamingTokenDependencies {
  client?: Pick<DeepgramClient, "auth">;
  ttlSeconds?: number;
  timeoutSeconds?: number;
  now?: () => number;
}

/**
 * Requests a short-lived Deepgram JWT (`POST /v1/auth/grant`) on the server
 * so the browser can open a direct WebSocket to Deepgram without ever seeing
 * `DEEPGRAM_API_KEY`.
 */
export async function createDeepgramStreamingToken(
  input: { languageMode: PreferredLanguage },
  deps?: DeepgramStreamingTokenDependencies,
): Promise<StreamingTokenData> {
  const languageConfig = resolveDeepgramLanguageConfig(input.languageMode);
  const ttlSeconds = deps?.ttlSeconds ?? DEEPGRAM_TOKEN_TTL_SECONDS;
  const timeoutSeconds = deps?.timeoutSeconds ?? DEEPGRAM_TOKEN_TIMEOUT_SECONDS;
  const nowMs = (deps?.now ?? Date.now)();

  const client =
    deps?.client ??
    new DeepgramClient({
      apiKey: getDeepgramEnv().deepgramApiKey,
    });

  try {
    const grantResponse = await client.auth.v1.tokens.grant(
      { ttl_seconds: ttlSeconds },
      {
        timeoutInSeconds: timeoutSeconds,
        maxRetries: 1,
      },
    );

    const accessToken =
      typeof grantResponse?.access_token === "string"
        ? grantResponse.access_token.trim()
        : "";

    if (!accessToken) {
      throw new ExternalServiceError(
        ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
        "Deepgram did not return a valid streaming access token.",
        502,
      );
    }

    const expiresInSeconds =
      typeof grantResponse.expires_in === "number" &&
      Number.isFinite(grantResponse.expires_in) &&
      grantResponse.expires_in > 0
        ? Math.round(grantResponse.expires_in)
        : ttlSeconds;

    const streaming: DeepgramStreamingConfig = {
      websocketUrl: DEEPGRAM_STREAMING_WS_URL,
      model: languageConfig.model,
      language: languageConfig.language,
      ...(languageConfig.language_hint
        ? { languageHints: languageConfig.language_hint }
        : {}),
      interimResults: true,
      smartFormat: true,
      punctuate: true,
      endpointingMs: 300,
    };

    return {
      accessToken,
      expiresInSeconds,
      expiresAt: new Date(nowMs + expiresInSeconds * 1000).toISOString(),
      streaming,
    };
  } catch (error) {
    const mapped = mapDeepgramError(error);
    logger.error("Deepgram streaming token grant failed", {
      code: mapped.code,
      statusCode: mapped.statusCode,
      languageMode: input.languageMode,
      error,
    });
    throw mapped;
  }
}

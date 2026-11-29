import { z } from "zod";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";
import { preferredLanguageSchema, uuidSchema } from "@/lib/validations/database";

export const MAX_AUDIO_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_MULTIPART_OVERHEAD_BYTES = 1024 * 1024; // 1 MB form field overhead
export const MAX_RECORDING_DURATION_SECONDS = 180;

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
] as const;

const MIME_CANONICAL_MAP: Record<string, string> = {
  "audio/webm": "audio/webm",
  "audio/ogg": "audio/ogg",
  "audio/wav": "audio/wav",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/mp4": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/x-m4a": "audio/mp4",
};

export const transcriptionMetadataSchema = z
  .object({
    attemptId: uuidSchema,
    languageMode: preferredLanguageSchema.default("en-IN"),
    durationSeconds: z
      .number()
      .finite("Duration must be a finite number.")
      .positive("Duration must be greater than 0 seconds.")
      .max(
        MAX_RECORDING_DURATION_SECONDS,
        `Recording duration cannot exceed ${MAX_RECORDING_DURATION_SECONDS} seconds.`,
      )
      .optional(),
  })
  .strict();

export type ValidatedTranscriptionMetadata = z.infer<typeof transcriptionMetadataSchema>;

/**
 * Normalizes a MIME type (stripping codec parameters like `;codecs=opus`) and
 * validates it against the explicit browser MediaRecorder allowlist.
 */
export function normalizeAndValidateAudioMimeType(rawMimeType: string | null | undefined): string {
  const baseMime = rawMimeType?.split(";")[0]?.trim().toLowerCase() ?? "";

  const canonical = MIME_CANONICAL_MAP[baseMime];
  if (!canonical) {
    throw new AppError(
      ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
      "Unsupported audio format. Supported formats: WebM (Opus), Ogg (Opus), WAV, and MP4/M4A.",
      415,
      {
        internalDetails: {
          receivedMimeType: baseMime || "missing",
        },
      },
    );
  }

  return canonical;
}

export function validateAudioSize(byteLength: number): void {
  if (!Number.isFinite(byteLength) || byteLength <= 0) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "Uploaded audio cannot be empty.",
      400,
    );
  }

  if (byteLength > MAX_AUDIO_UPLOAD_BYTES) {
    throw new AppError(
      ERROR_CODES.PAYLOAD_TOO_LARGE,
      "Audio upload exceeds the maximum allowed size of 10 MB.",
      413,
      {
        internalDetails: {
          byteLength,
          maxBytes: MAX_AUDIO_UPLOAD_BYTES,
        },
      },
    );
  }
}

export function parseOptionalDurationField(rawValue: FormDataEntryValue | null): number | undefined {
  if (rawValue === null) {
    return undefined;
  }

  if (typeof rawValue !== "string") {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "durationSeconds must be a numeric value.",
      400,
    );
  }

  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "durationSeconds must be a valid number.",
      400,
    );
  }

  return parsed;
}

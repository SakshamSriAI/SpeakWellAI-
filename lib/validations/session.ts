import { z } from "zod";
import { AuthenticationError, ERROR_CODES } from "@/lib/utils/errors";

/**
 * POST /api/session accepts an empty body or an empty JSON object in Phase 1.
 * Rejects unknown fields or non-object payloads cleanly with VALIDATION_ERROR.
 */
export const initializeSessionBodySchema = z.object({}).strict();

export type InitializeSessionBody = z.infer<typeof initializeSessionBodySchema>;

const BEARER_HEADER_REGEX = /^Bearer\s+([^\s]+)$/i;
const MAX_BEARER_TOKEN_LENGTH = 4096;

/**
 * Extracts and validates an optional Authorization Bearer token header.
 * Returns null when no Authorization header is present.
 */
export function extractBearerToken(authorizationHeader: string | null): string | null {
  if (authorizationHeader === null) {
    return null;
  }

  const trimmed = authorizationHeader.trim();
  if (trimmed.length === 0) {
    throw new AuthenticationError(
      ERROR_CODES.INVALID_SESSION,
      "Authorization header cannot be empty.",
      401,
    );
  }

  const match = BEARER_HEADER_REGEX.exec(trimmed);
  if (!match || !match[1]) {
    throw new AuthenticationError(
      ERROR_CODES.INVALID_SESSION,
      "Authorization header must use the Bearer scheme.",
      401,
    );
  }

  if (match[1].length > MAX_BEARER_TOKEN_LENGTH) {
    throw new AuthenticationError(
      ERROR_CODES.INVALID_SESSION,
      "Authorization token exceeds maximum allowed length.",
      401,
    );
  }

  return match[1];
}

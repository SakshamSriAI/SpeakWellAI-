import { z } from "zod";
import { AppError, ERROR_CODES, toSafeAppError } from "@/lib/utils/errors";

const DEFAULT_MAX_JSON_BYTES = 16 * 1024;

export function validateWithSchema<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw toSafeAppError(result.error);
  }
  return result.data;
}

export interface ParseJsonBodyOptions {
  allowEmpty?: boolean;
  maxBytes?: number;
}

function isJsonContentType(contentType: string): boolean {
  const mime = contentType.split(";")[0]?.trim().toLowerCase();
  return mime === "application/json" || Boolean(mime?.endsWith("+json"));
}

/**
 * Safely parses and validates a JSON Request body with Zod, enforcing payload
 * size limits and Content-Type checks when a body is supplied.
 */
export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  options?: ParseJsonBodyOptions,
): Promise<T> {
  const allowEmpty = options?.allowEmpty ?? false;
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_JSON_BYTES;

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new AppError(
        ERROR_CODES.PAYLOAD_TOO_LARGE,
        "Request body exceeds maximum allowed size.",
        413,
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch (error) {
    throw new AppError(ERROR_CODES.INVALID_JSON, "Unable to read request body.", 400, {
      cause: error,
    });
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new AppError(
      ERROR_CODES.PAYLOAD_TOO_LARGE,
      "Request body exceeds maximum allowed size.",
      413,
    );
  }

  if (rawText.trim().length === 0) {
    if (allowEmpty) {
      return validateWithSchema(schema, {});
    }
    throw new AppError(ERROR_CODES.INVALID_JSON, "Request body cannot be empty.", 400);
  }

  const contentType = request.headers.get("content-type");
  if (contentType && !isJsonContentType(contentType)) {
    throw new AppError(
      ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
      "Content-Type must be application/json.",
      415,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    throw new AppError(ERROR_CODES.INVALID_JSON, "Request body must contain valid JSON.", 400, {
      cause: error,
    });
  }

  return validateWithSchema(schema, parsedJson);
}

import "server-only";

import { NextResponse } from "next/server";
import type { ApiErrorResponse, ApiSuccessResponse } from "@/types";
import { AppError, ERROR_CODES, toSafeAppError } from "./errors";
import { logger, serializeErrorForLog } from "./logger";

const DEFAULT_NO_STORE_HEADER = "private, no-cache, no-store, must-revalidate, max-age=0";
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

export function sanitizeRequestId(raw: string | null): string | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  return REQUEST_ID_PATTERN.test(trimmed) ? trimmed : undefined;
}

function buildResponseHeaders(customHeaders?: HeadersInit): Headers {
  const headers = new Headers(customHeaders);
  if (!headers.has("Cache-Control")) {
    headers.set("Cache-Control", DEFAULT_NO_STORE_HEADER);
  }
  if (!headers.has("X-Content-Type-Options")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  return headers;
}

export function successResponse<T>(
  data: T,
  options?: { status?: number; headers?: HeadersInit },
): NextResponse<ApiSuccessResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      data,
      error: null,
    },
    {
      status: options?.status ?? 200,
      headers: buildResponseHeaders(options?.headers),
    },
  );
}

export function errorResponse(
  error: AppError,
  options?: { headers?: HeadersInit },
): NextResponse<ApiErrorResponse> {
  const headers = buildResponseHeaders(options?.headers);
  if (error.code === ERROR_CODES.RATE_LIMITED && !headers.has("Retry-After")) {
    const retryAfter = error.internalDetails?.retryAfterSeconds;
    if (typeof retryAfter === "number" && retryAfter > 0) {
      headers.set("Retry-After", String(retryAfter));
    }
  }

  return NextResponse.json(
    {
      success: false,
      data: null,
      error: {
        code: error.code,
        message: error.message,
      },
    },
    {
      status: error.statusCode,
      headers,
    },
  );
}

export function handleApiError(
  error: unknown,
  context?: { route?: string; requestId?: string | null; headers?: HeadersInit },
): NextResponse<ApiErrorResponse> {
  const safeError = toSafeAppError(error);
  const safeRequestId = sanitizeRequestId(context?.requestId ?? null);

  const logMeta: Record<string, unknown> = {
    route: context?.route ?? "unknown",
    requestId: safeRequestId,
    code: safeError.code,
    statusCode: safeError.statusCode,
    internalDetails: safeError.internalDetails,
    cause: safeError.cause !== undefined ? serializeErrorForLog(safeError.cause) : undefined,
  };

  if (safeError.statusCode >= 500) {
    logger.error(safeError.message, logMeta);
  } else {
    logger.warn(safeError.message, logMeta);
  }

  return errorResponse(safeError, { headers: context?.headers });
}

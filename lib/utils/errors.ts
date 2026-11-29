import { ZodError } from "zod";

export const ERROR_CODES = {
  CONFIGURATION_ERROR: "CONFIGURATION_ERROR",
  DATABASE_UNAVAILABLE: "DATABASE_UNAVAILABLE",
  AUTH_SERVICE_UNAVAILABLE: "AUTH_SERVICE_UNAVAILABLE",
  GUEST_AUTH_DISABLED: "GUEST_AUTH_DISABLED",
  AUTH_FAILED: "AUTH_FAILED",
  SESSION_EXPIRED: "SESSION_EXPIRED",
  INVALID_SESSION: "INVALID_SESSION",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  INVALID_JSON: "INVALID_JSON",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  UNSUPPORTED_MEDIA_TYPE: "UNSUPPORTED_MEDIA_TYPE",
  RATE_LIMITED: "RATE_LIMITED",
  NOT_FOUND: "NOT_FOUND",
  TRANSCRIPTION_TIMEOUT: "TRANSCRIPTION_TIMEOUT",
  TRANSCRIPTION_UNAVAILABLE: "TRANSCRIPTION_UNAVAILABLE",
  TRANSCRIPTION_UNPROCESSABLE_AUDIO: "TRANSCRIPTION_UNPROCESSABLE_AUDIO",
  EVALUATION_ALREADY_EXISTS: "EVALUATION_ALREADY_EXISTS",
  EVALUATION_TIMEOUT: "EVALUATION_TIMEOUT",
  EVALUATION_UNAVAILABLE: "EVALUATION_UNAVAILABLE",
  EVALUATION_INVALID_RESPONSE: "EVALUATION_INVALID_RESPONSE",
  SESSION_ALREADY_COMPLETED: "SESSION_ALREADY_COMPLETED",
  SESSION_NOT_ACTIVE: "SESSION_NOT_ACTIVE",
  FORBIDDEN_CLIENT_USAGE: "FORBIDDEN_CLIENT_USAGE",
  INTERNAL_SERVER_ERROR: "INTERNAL_SERVER_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface AppErrorOptions {
  cause?: unknown;
  internalDetails?: Record<string, unknown>;
}

/**
 * Application error with a public-safe error code/message and optional internal diagnostics.
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly internalDetails?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode = 500,
    options?: AppErrorOptions,
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.internalDetails = options?.internalDetails;
  }
}

export class ConfigurationError extends AppError {
  constructor(message = "Server configuration is incomplete or invalid.", options?: AppErrorOptions) {
    super(ERROR_CODES.CONFIGURATION_ERROR, message, 503, options);
    this.name = "ConfigurationError";
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request parameters.", options?: AppErrorOptions) {
    super(ERROR_CODES.VALIDATION_ERROR, message, 400, options);
    this.name = "ValidationError";
  }
}

export class AuthenticationError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.UNAUTHENTICATED,
    message = "Authentication failed.",
    statusCode = 401,
    options?: AppErrorOptions,
  ) {
    super(code, message, statusCode, options);
    this.name = "AuthenticationError";
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    code: ErrorCode = ERROR_CODES.DATABASE_UNAVAILABLE,
    message = "Dependent service is temporarily unavailable.",
    statusCode = 503,
    options?: AppErrorOptions,
  ) {
    super(code, message, statusCode, options);
    this.name = "ExternalServiceError";
  }
}

function formatZodIssues(error: ZodError): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) {
    return "Request payload validation failed.";
  }

  const path = firstIssue.path.length > 0 ? `${firstIssue.path.join(".")}: ` : "";
  return `${path}${firstIssue.message}`;
}

/**
 * Normalizes any thrown error into an AppError safe for API serialization.
 */
export function toSafeAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  if (error instanceof ZodError) {
    return new ValidationError(formatZodIssues(error), {
      cause: error,
      internalDetails: {
        issueCount: error.issues.length,
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          code: issue.code,
          message: issue.message,
        })),
      },
    });
  }

  return new AppError(
    ERROR_CODES.INTERNAL_SERVER_ERROR,
    "An unexpected server error occurred.",
    500,
    { cause: error },
  );
}

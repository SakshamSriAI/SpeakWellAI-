import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError, z } from "zod";
import {
  AppError,
  ConfigurationError,
  ERROR_CODES,
  toSafeAppError,
} from "@/lib/utils/errors";
import { redactSensitiveData, serializeErrorForLog } from "@/lib/utils/logger";

describe("Error normalization and redaction utilities", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("normalizes AppError, ZodError, and unknown errors safely", () => {
    const custom = new ConfigurationError("Missing config");
    expect(toSafeAppError(custom)).toBe(custom);

    const schema = z.object({ locale: z.string().min(2) });
    const parsed = schema.safeParse({ locale: "a" });
    expect(parsed.success).toBe(false);

    const zodAppError = toSafeAppError((parsed as { error: ZodError }).error);
    expect(zodAppError.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(zodAppError.statusCode).toBe(400);
    expect(zodAppError.message).toContain("locale");

    const unknownError = toSafeAppError(new Error("postgres://user:password@internal-host/db"));
    expect(unknownError).toBeInstanceOf(AppError);
    expect(unknownError.code).toBe(ERROR_CODES.INTERNAL_SERVER_ERROR);
    expect(unknownError.statusCode).toBe(500);
    expect(unknownError.message).toBe("An unexpected server error occurred.");
    expect(unknownError.message).not.toContain("password");
  });

  it("redacts sensitive keys, Bearer headers, and JWT strings in logs", () => {
    const fakeJwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.signature123";
    const redacted = redactSensitiveData({
      route: "/api/session",
      access_token: "secret-access",
      refreshToken: "secret-refresh",
      authorization: "Bearer abc.def.ghi",
      service_role_key: "sr-key",
      deepgramApiKey: "dg-key",
      nested: {
        cookie: "sb-auth-token=xyz",
        rawJwt: fakeJwt,
        bearerText: "Bearer something-secret",
        safeField: "ok",
      },
    }) as Record<string, unknown>;

    expect(redacted.access_token).toBe("[REDACTED]");
    expect(redacted.refreshToken).toBe("[REDACTED]");
    expect(redacted.authorization).toBe("[REDACTED]");
    expect(redacted.service_role_key).toBe("[REDACTED]");
    expect(redacted.deepgramApiKey).toBe("[REDACTED]");

    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.cookie).toBe("[REDACTED]");
    expect(nested.rawJwt).toBe("[REDACTED]");
    expect(nested.bearerText).toBe("[REDACTED]");
    expect(nested.safeField).toBe("ok");
  });

  it("handles circular references and serializes errors cleanly", () => {
    const circular: Record<string, unknown> = { ok: true };
    circular.self = circular;

    const result = redactSensitiveData(circular) as Record<string, unknown>;
    expect(result.ok).toBe(true);
    expect(result.self).toBe("[Circular]");

    const serialized = serializeErrorForLog(
      new AppError(ERROR_CODES.DATABASE_UNAVAILABLE, "DB down", 503),
    );
    expect(serialized).toEqual({
      name: "AppError",
      message: "DB down",
      code: ERROR_CODES.DATABASE_UNAVAILABLE,
      statusCode: 503,
    });
  });

  it("checks logger writes sanitized JSON without throwing", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    return import("@/lib/utils/logger").then(({ logger }) => {
      logger.warn("Session rejected", { access_token: "secret", reason: "expired" });
      logger.error("Upstream failure", { apiKey: "secret-key" });

      expect(warnSpy).toHaveBeenCalledOnce();
      expect(warnSpy.mock.calls[0]?.[0]).not.toContain("secret");
      expect(errorSpy).toHaveBeenCalledOnce();
      expect(errorSpy.mock.calls[0]?.[0]).not.toContain("secret-key");
    });
  });
});

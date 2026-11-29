import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthSessionMissingError,
  type User,
} from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const mockGetUser = vi.fn();
const mockSignInAnonymously = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => {
  res.headers.set(
    "Cache-Control",
    "private, no-cache, no-store, must-revalidate, max-age=0",
  );
  return res;
});

let mockHasAuthCookies = false;

const mockCreateRouteHandlerSupabaseClient = vi.fn(async () => ({
  supabase: {
    auth: {
      getUser: mockGetUser,
      signInAnonymously: mockSignInAnonymously,
      signOut: mockSignOut,
    },
  },
  hasAuthCookies: mockHasAuthCookies,
  getResponseHeaders: () => ({
    "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  }),
  applyToResponse: mockApplyToResponse,
}));

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: mockCreateRouteHandlerSupabaseClient,
}));

function buildUser(overrides?: Partial<User>): User {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    aud: "authenticated",
    role: "authenticated",
    email: "",
    phone: "",
    app_metadata: {},
    user_metadata: { account_tier: "guest" },
    identities: [],
    created_at: "2026-11-29T07:00:00.000Z",
    is_anonymous: true,
    ...overrides,
  };
}

function assertStandardEnvelope(body: Record<string, unknown>) {
  expect(typeof body.success).toBe("boolean");
  expect("data" in body).toBe(true);
  expect("error" in body).toBe(true);

  if (body.success === true) {
    expect(body.error).toBeNull();
    expect(body.data).not.toBeNull();
  } else {
    expect(body.data).toBeNull();
    expect(body.error).toEqual(
      expect.objectContaining({
        code: expect.any(String),
        message: expect.any(String),
      }),
    );
  }
}

describe("/api/session", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    mockHasAuthCookies = false;
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("GET /api/session", () => {
    it("returns 503 CONFIGURATION_ERROR when Supabase public env is missing", async () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(503);
      assertStandardEnvelope(body);
      expect((body.error as { code: string }).code).toBe(ERROR_CODES.CONFIGURATION_ERROR);
    });

    it("handles unauthenticated requests cleanly without tokens or cookies", async () => {
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthSessionMissingError(),
      });

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(200);
      assertStandardEnvelope(body);
      expect(body.data).toEqual({
        authenticated: false,
        status: "unauthenticated",
        isGuest: false,
        canUpgrade: false,
        user: null,
      });
      expect(mockSignOut).not.toHaveBeenCalled();
    });

    it("identifies an active guest session and never exposes access or refresh tokens", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: {
          user: buildUser(),
        },
        error: null,
      });

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(200);
      assertStandardEnvelope(body);
      expect(body.data).toEqual({
        authenticated: true,
        status: "guest",
        isGuest: true,
        canUpgrade: true,
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          isAnonymous: true,
          email: null,
          authProvider: "anonymous",
          createdAt: "2026-11-29T07:00:00.000Z",
        },
      });

      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain("access_token");
      expect(serialized).not.toContain("refresh_token");
    });

    it("identifies an upgraded authenticated user session", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: {
          user: buildUser({
            is_anonymous: false,
            email: "aarav@example.com",
            app_metadata: { provider: "email" },
          }),
        },
        error: null,
      });

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(200);
      assertStandardEnvelope(body);
      expect(body.data).toEqual({
        authenticated: true,
        status: "authenticated",
        isGuest: false,
        canUpgrade: false,
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          isAnonymous: false,
          email: "aarav@example.com",
          authProvider: "email",
          createdAt: "2026-11-29T07:00:00.000Z",
        },
      });
    });

    it("rejects expired session cookies with 401 SESSION_EXPIRED and applies cookie clearing to response", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthApiError("Session expired", 401, "session_expired"),
      });

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(401);
      assertStandardEnvelope(body);
      expect((body.error as { code: string }).code).toBe(ERROR_CODES.SESSION_EXPIRED);
      expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
      expect(mockApplyToResponse).toHaveBeenCalledTimes(1);
    });

    it("handles malformed, oversized, and invalid Bearer Authorization headers", async () => {
      const { GET } = await import("@/app/api/session/route");

      const malformedRes = await GET(
        new NextRequest("http://localhost:3000/api/session", {
          headers: { authorization: "Basic abc123" },
        }),
      );
      const malformedBody = (await malformedRes.json()) as Record<string, unknown>;
      expect(malformedRes.status).toBe(401);
      assertStandardEnvelope(malformedBody);
      expect((malformedBody.error as { code: string }).code).toBe(ERROR_CODES.INVALID_SESSION);

      const oversizedRes = await GET(
        new NextRequest("http://localhost:3000/api/session", {
          headers: { authorization: `Bearer ${"a".repeat(4100)}` },
        }),
      );
      const oversizedBody = (await oversizedRes.json()) as Record<string, unknown>;
      expect(oversizedRes.status).toBe(401);
      assertStandardEnvelope(oversizedBody);
      expect((oversizedBody.error as { code: string }).code).toBe(ERROR_CODES.INVALID_SESSION);

      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthApiError("Invalid JWT", 403, "bad_jwt"),
      });

      const badJwtRes = await GET(
        new NextRequest("http://localhost:3000/api/session", {
          headers: { authorization: "Bearer expired.jwt.token" },
        }),
      );
      const badJwtBody = (await badJwtRes.json()) as Record<string, unknown>;
      expect(badJwtRes.status).toBe(401);
      assertStandardEnvelope(badJwtBody);
      expect((badJwtBody.error as { code: string }).code).toBe(ERROR_CODES.SESSION_EXPIRED);
      expect(mockGetUser).toHaveBeenCalledWith("expired.jwt.token");
    });

    it("returns 503 AUTH_SERVICE_UNAVAILABLE when Supabase Auth is unreachable", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthRetryableFetchError("Fetch failed", 503),
      });

      const { GET } = await import("@/app/api/session/route");
      const response = await GET(new NextRequest("http://localhost:3000/api/session"));
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(503);
      assertStandardEnvelope(body);
      expect((body.error as { code: string }).code).toBe(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
      );
      expect(mockSignOut).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/session", () => {
    it("initializes a new guest session via Supabase Auth without exposing tokens", async () => {
      mockSignInAnonymously.mockResolvedValue({
        data: {
          user: buildUser(),
          session: {
            access_token: "super-secret-access-token",
            refresh_token: "super-secret-refresh-token",
          },
        },
        error: null,
      });

      const { POST } = await import("@/app/api/session/route");
      const response = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
        }),
      );
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(201);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(mockApplyToResponse).toHaveBeenCalledTimes(1);
      assertStandardEnvelope(body);
      expect(body.data).toEqual({
        created: true,
        authenticated: true,
        status: "guest",
        isGuest: true,
        canUpgrade: true,
        user: {
          id: "11111111-1111-4111-8111-111111111111",
          isAnonymous: true,
          email: null,
          authProvider: "anonymous",
          createdAt: "2026-11-29T07:00:00.000Z",
        },
      });

      expect(mockSignInAnonymously).toHaveBeenCalledWith({
        options: {
          data: {
            account_tier: "guest",
            created_via: "web_guest_session",
          },
        },
      });

      const serialized = JSON.stringify(body);
      expect(serialized).not.toContain("super-secret-access-token");
      expect(serialized).not.toContain("super-secret-refresh-token");
    });

    it("prevents duplicate guest session creation when an active session already exists", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: { user: buildUser() },
        error: null,
      });

      const { POST } = await import("@/app/api/session/route");
      const response = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({}),
        }),
      );
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(200);
      assertStandardEnvelope(body);
      expect((body.data as { created: boolean }).created).toBe(false);
      expect(mockSignInAnonymously).not.toHaveBeenCalled();
    });

    it("replaces an expired cookie session with a fresh guest session", async () => {
      mockHasAuthCookies = true;
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthApiError("Refresh token expired", 401, "refresh_token_not_found"),
      });
      mockSignInAnonymously.mockResolvedValue({
        data: { user: buildUser(), session: null },
        error: null,
      });

      const { POST } = await import("@/app/api/session/route");
      const response = await POST(
        new NextRequest("http://localhost:3000/api/session", { method: "POST" }),
      );
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(201);
      assertStandardEnvelope(body);
      expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
      expect((body.data as { created: boolean }).created).toBe(true);
    });

    it("rejects malformed JSON, unknown fields, unsupported Content-Type, and oversized payloads", async () => {
      const { POST } = await import("@/app/api/session/route");

      const badJsonRes = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{bad-json",
        }),
      );
      const badJsonBody = (await badJsonRes.json()) as Record<string, unknown>;
      expect(badJsonRes.status).toBe(400);
      assertStandardEnvelope(badJsonBody);
      expect((badJsonBody.error as { code: string }).code).toBe(ERROR_CODES.INVALID_JSON);

      const unknownFieldRes = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ userId: "spoofed-id" }),
        }),
      );
      const unknownFieldBody = (await unknownFieldRes.json()) as Record<string, unknown>;
      expect(unknownFieldRes.status).toBe(400);
      assertStandardEnvelope(unknownFieldBody);
      expect((unknownFieldBody.error as { code: string }).code).toBe(
        ERROR_CODES.VALIDATION_ERROR,
      );

      const wrongMediaRes = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "content-type": "text/plain" },
          body: "{}",
        }),
      );
      const wrongMediaBody = (await wrongMediaRes.json()) as Record<string, unknown>;
      expect(wrongMediaRes.status).toBe(415);
      assertStandardEnvelope(wrongMediaBody);
      expect((wrongMediaBody.error as { code: string }).code).toBe(
        ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
      );

      const oversizedRes = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pad: "x".repeat(20_000) }),
        }),
      );
      const oversizedBody = (await oversizedRes.json()) as Record<string, unknown>;
      expect(oversizedRes.status).toBe(413);
      assertStandardEnvelope(oversizedBody);
      expect((oversizedBody.error as { code: string }).code).toBe(
        ERROR_CODES.PAYLOAD_TOO_LARGE,
      );
    });

    it("handles disabled anonymous sign-ins, rate limits, and auth outages gracefully", async () => {
      const { POST } = await import("@/app/api/session/route");

      mockSignInAnonymously.mockResolvedValueOnce({
        data: { user: null, session: null },
        error: new AuthApiError(
          "Anonymous sign-ins are disabled",
          422,
          "anonymous_provider_disabled",
        ),
      });
      const disabledRes = await POST(
        new NextRequest("http://localhost:3000/api/session", { method: "POST" }),
      );
      const disabledBody = (await disabledRes.json()) as Record<string, unknown>;
      expect(disabledRes.status).toBe(503);
      assertStandardEnvelope(disabledBody);
      expect((disabledBody.error as { code: string }).code).toBe(
        ERROR_CODES.GUEST_AUTH_DISABLED,
      );

      mockSignInAnonymously.mockResolvedValueOnce({
        data: { user: null, session: null },
        error: new AuthApiError("Rate limit exceeded", 429, "over_request_rate_limit"),
      });
      const rateLimitRes = await POST(
        new NextRequest("http://localhost:3000/api/session", { method: "POST" }),
      );
      const rateLimitBody = (await rateLimitRes.json()) as Record<string, unknown>;
      expect(rateLimitRes.status).toBe(429);
      assertStandardEnvelope(rateLimitBody);
      expect((rateLimitBody.error as { code: string }).code).toBe(ERROR_CODES.AUTH_FAILED);

      mockSignInAnonymously.mockResolvedValueOnce({
        data: { user: null, session: null },
        error: new AuthRetryableFetchError("Upstream timeout", 503),
      });
      const outageRes = await POST(
        new NextRequest("http://localhost:3000/api/session", { method: "POST" }),
      );
      const outageBody = (await outageRes.json()) as Record<string, unknown>;
      expect(outageRes.status).toBe(503);
      assertStandardEnvelope(outageBody);
      expect((outageBody.error as { code: string }).code).toBe(
        ERROR_CODES.AUTH_SERVICE_UNAVAILABLE,
      );
    });

    it("enforces per-IP rate limiting on repeated POST /api/session calls", async () => {
      mockSignInAnonymously.mockResolvedValue({
        data: { user: buildUser(), session: null },
        error: null,
      });

      const { POST } = await import("@/app/api/session/route");

      for (let i = 0; i < 20; i += 1) {
        const res = await POST(
          new NextRequest("http://localhost:3000/api/session", {
            method: "POST",
            headers: { "x-forwarded-for": "198.51.100.7" },
          }),
        );
        expect(res.status).toBe(201);
      }

      const throttledRes = await POST(
        new NextRequest("http://localhost:3000/api/session", {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.7" },
        }),
      );
      const throttledBody = (await throttledRes.json()) as Record<string, unknown>;

      expect(throttledRes.status).toBe(429);
      expect(Number(throttledRes.headers.get("retry-after"))).toBeGreaterThan(0);
      assertStandardEnvelope(throttledBody);
      expect((throttledBody.error as { code: string }).code).toBe(
        ERROR_CODES.RATE_LIMITED,
      );
    });
  });
});

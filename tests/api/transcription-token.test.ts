import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, ExternalServiceError } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockCreateDeepgramStreamingToken = vi.fn();

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
      },
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/services/deepgram.service", () => ({
  createDeepgramStreamingToken: mockCreateDeepgramStreamingToken,
}));

function makeTokenRequest(body: unknown, ip = "127.0.0.1"): NextRequest {
  return new NextRequest("http://localhost:3000/api/transcription/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/transcription/token", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      DEEPGRAM_API_KEY: "dg-secret-master-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it("issues a temporary token for an authenticated guest session without exposing DEEPGRAM_API_KEY", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockCreateDeepgramStreamingToken.mockResolvedValue({
      accessToken: "temp-jwt-token",
      expiresInSeconds: 30,
      expiresAt: "2026-11-29T12:00:30.000Z",
      streaming: {
        websocketUrl: "wss://api.deepgram.com/v1/listen",
        model: "nova-3",
        language: "multi",
        languageHints: ["en", "hi"],
        interimResults: true,
        smartFormat: true,
        punctuate: true,
        endpointingMs: 300,
      },
    });

    const { POST } = await import("@/app/api/transcription/token/route");
    const response = await POST(makeTokenRequest({ languageMode: "hinglish" }));
    const rawText = await response.text();
    const body = JSON.parse(rawText);

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.accessToken).toBe("temp-jwt-token");
    expect(body.data.streaming.language).toBe("multi");
    expect(rawText).not.toContain("dg-secret-master-key");
  });

  it("returns 401 when unauthenticated", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { POST } = await import("@/app/api/transcription/token/route");
    const response = await POST(makeTokenRequest({ languageMode: "en-IN" }));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
  });

  it("returns 400 on invalid request body", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });

    const { POST } = await import("@/app/api/transcription/token/route");
    const response = await POST(
      makeTokenRequest({ languageMode: "fr-FR", extra: true }),
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("returns 503 when DEEPGRAM_API_KEY is missing", async () => {
    delete process.env.DEEPGRAM_API_KEY;
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });

    const { POST } = await import("@/app/api/transcription/token/route");
    const response = await POST(makeTokenRequest({ languageMode: "en-IN" }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.CONFIGURATION_ERROR);
  });

  it("returns 502 when Deepgram token grant fails", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockCreateDeepgramStreamingToken.mockRejectedValue(
      new ExternalServiceError(
        ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
        "Deepgram unavailable",
        502,
      ),
    );

    const { POST } = await import("@/app/api/transcription/token/route");
    const response = await POST(makeTokenRequest({ languageMode: "en-IN" }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.TRANSCRIPTION_UNAVAILABLE);
  });

  it("enforces rate limiting after 20 requests", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockCreateDeepgramStreamingToken.mockResolvedValue({
      accessToken: "temp-jwt-token",
      expiresInSeconds: 30,
      expiresAt: "2026-11-29T12:00:30.000Z",
      streaming: {
        websocketUrl: "wss://api.deepgram.com/v1/listen",
        model: "nova-3",
        language: "en-IN",
        interimResults: true,
        smartFormat: true,
        punctuate: true,
        endpointingMs: 300,
      },
    });

    const { POST } = await import("@/app/api/transcription/token/route");
    for (let i = 0; i < 20; i++) {
      const okRes = await POST(
        makeTokenRequest({ languageMode: "en-IN" }, "10.0.0.55"),
      );
      expect(okRes.status).toBe(200);
    }

    const limitedRes = await POST(
      makeTokenRequest({ languageMode: "en-IN" }, "10.0.0.55"),
    );
    const body = await limitedRes.json();
    expect(limitedRes.status).toBe(429);
    expect(body.error.code).toBe(ERROR_CODES.RATE_LIMITED);
  });
});

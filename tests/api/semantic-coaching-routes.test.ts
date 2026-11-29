import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";

const mockGetUser = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetOwnedPracticeSession = vi.fn();
const mockGenerateSemanticCoaching = vi.fn();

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

vi.mock("@/lib/services/practice.service", () => ({
  getOwnedPracticeSession: mockGetOwnedPracticeSession,
}));

vi.mock("@/lib/services/semantic-coaching-gemini.service", () => ({
  generateSemanticCoachingWithGemini: mockGenerateSemanticCoaching,
}));

function buildValidBody(overrides: Record<string, unknown> = {}) {
  return {
    questionText: "Tell me about a time you solved a difficult problem.",
    category: "hr_interview",
    languageMode: "en-IN",
    recentTranscript:
      "At my previous job, our checkout API was timing out during peak hours.",
    previousSuggestions: [],
    ...overrides,
  };
}

describe("POST /api/coaching/semantic", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      GEMINI_API_KEY: "test-gemini-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it("returns 401 when unauthenticated", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { POST } = await import("@/app/api/coaching/semantic/route");
    const req = new NextRequest("http://localhost:3000/api/coaching/semantic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildValidBody()),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
    expect(mockGenerateSemanticCoaching).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid request payload", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });

    const { POST } = await import("@/app/api/coaching/semantic/route");
    const req = new NextRequest("http://localhost:3000/api/coaching/semantic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ questionText: "Hi", recentTranscript: "" }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("verifies sessionId ownership and returns 404 when session is not owned", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });
    mockGetOwnedPracticeSession.mockRejectedValue(
      new AppError(
        ERROR_CODES.NOT_FOUND,
        "Practice session was not found.",
        404,
      ),
    );

    const { POST } = await import("@/app/api/coaching/semantic/route");
    const req = new NextRequest("http://localhost:3000/api/coaching/semantic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildValidBody({ sessionId: SESSION_ID })),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.success).toBe(false);
    expect(mockGetOwnedPracticeSession).toHaveBeenCalledWith(
      expect.anything(),
      USER_ID,
      SESSION_ID,
    );
    expect(mockGenerateSemanticCoaching).not.toHaveBeenCalled();
  });

  it("returns 200 with semantic suggestion for authenticated guest or user", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockGetOwnedPracticeSession.mockResolvedValue({ id: SESSION_ID });
    mockGenerateSemanticCoaching.mockResolvedValue({
      shouldSuggest: true,
      suggestion: {
        category: "specificity",
        topicKey: "describe-root-cause",
        title: "Explain the root cause",
        message: "Mention what caused the timeout before describing your fix.",
        reason: "Adding the root cause makes your problem-solving story clearer.",
        evidence: "our checkout API was timing out",
        priority: "high",
        confidence: 0.85,
      },
      addressedPreviousTopicKeys: [],
    });

    const { POST } = await import("@/app/api/coaching/semantic/route");
    const req = new NextRequest("http://localhost:3000/api/coaching/semantic", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(buildValidBody({ sessionId: SESSION_ID })),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.shouldSuggest).toBe(true);
    expect(json.data.suggestion.topicKey).toBe("describe-root-cause");
    expect(mockGenerateSemanticCoaching).toHaveBeenCalledTimes(1);
  });

  it("enforces rate limits (429) on repeated calls", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });
    mockGenerateSemanticCoaching.mockResolvedValue({
      shouldSuggest: false,
      suggestion: null,
      addressedPreviousTopicKeys: [],
    });

    const { POST } = await import("@/app/api/coaching/semantic/route");

    let lastStatus = 200;
    for (let i = 0; i < 26; i++) {
      const req = new NextRequest(
        "http://localhost:3000/api/coaching/semantic",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-forwarded-for": "198.51.100.42",
          },
          body: JSON.stringify(buildValidBody()),
        },
      );
      const res = await POST(req);
      lastStatus = res.status;
    }

    expect(lastStatus).toBe(429);
  });
});

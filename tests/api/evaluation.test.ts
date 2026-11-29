import { AuthApiError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, ERROR_CODES, ExternalServiceError } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ATTEMPT_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const EVALUATION_ID = "44444444-4444-4444-8444-444444444444";

const mockGetUser = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetOwnedPracticeAttempt = vi.fn();
const mockGetSpeakingEvaluationForAttempt = vi.fn();
const mockGetPracticeAttemptEvaluationContext = vi.fn();
const mockSaveAttemptLiveInsights = vi.fn();
const mockSaveSpeakingEvaluation = vi.fn();
const mockEvaluateTranscriptWithGemini = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn(() => ({ admin: true }));

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
        signOut: mockSignOut,
      },
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: mockCreateAdminSupabaseClient,
}));

vi.mock("@/lib/services/practice.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/services/practice.service")>();
  return {
    ...actual,
    getOwnedPracticeAttempt: mockGetOwnedPracticeAttempt,
    getSpeakingEvaluationForAttempt: mockGetSpeakingEvaluationForAttempt,
    getPracticeAttemptEvaluationContext: mockGetPracticeAttemptEvaluationContext,
    saveAttemptLiveInsights: mockSaveAttemptLiveInsights,
    saveSpeakingEvaluation: mockSaveSpeakingEvaluation,
  };
});

vi.mock("@/lib/services/gemini.service", () => ({
  evaluateTranscriptWithGemini: mockEvaluateTranscriptWithGemini,
}));

function buildJsonRequest(
  body: unknown,
  headers?: Record<string, string>,
): NextRequest {
  return new NextRequest("http://localhost:3000/api/evaluation", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  });
}

function createSampleAttempt(overrides?: Record<string, unknown>) {
  return {
    id: ATTEMPT_ID,
    session_id: SESSION_ID,
    user_id: USER_ID,
    question_id: null,
    prompt_text: "Tell me about a project you built during college.",
    transcript:
      "I built a web application using Next.js and Supabase to help students practice interviews.",
    transcript_language: "en-IN",
    attempt_number: 1,
    duration_seconds: 22,
    created_at: "2026-11-29T00:00:00.000Z",
    ...overrides,
  };
}

function createSampleGeminiOutput() {
  return {
    overall_score: 81,
    confidence_score: 82,
    clarity_score: 84,
    grammar_score: 78,
    fluency_score: 80,
    vocabulary_score: 79,
    feedback_summary:
      "Clear and well-structured response with a concrete example of what you built.",
    strengths: ["Directly answered the prompt.", "Mentioned specific technologies."],
    suggestions: ["Add one measurable outcome or user benefit."],
    improved_response:
      "In college, I built a web app using Next.js and Supabase that helps students practice mock interviews and track their progress.",
  };
}

function createSampleSavedRow() {
  const output = createSampleGeminiOutput();
  return {
    id: EVALUATION_ID,
    attempt_id: ATTEMPT_ID,
    user_id: USER_ID,
    overall_score: output.overall_score,
    confidence_score: output.confidence_score,
    clarity_score: output.clarity_score,
    grammar_score: output.grammar_score,
    fluency_score: output.fluency_score,
    vocabulary_score: output.vocabulary_score,
    feedback_summary: output.feedback_summary,
    strengths: output.strengths,
    improvement_suggestions: output.suggestions,
    improved_example_response: output.improved_response,
    created_at: "2026-11-29T00:01:00.000Z",
  };
}

describe("POST /api/evaluation", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test_key",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test_key",
      GEMINI_API_KEY: "gemini-test-secret-key",
    };

    mockHasAuthCookies = true;
    mockGetUser.mockReset();
    mockSignOut.mockReset();
    mockApplyToResponse.mockClear();
    mockGetOwnedPracticeAttempt.mockReset();
    mockGetSpeakingEvaluationForAttempt.mockReset();
    mockGetPracticeAttemptEvaluationContext.mockReset();
    mockSaveSpeakingEvaluation.mockReset();
    mockEvaluateTranscriptWithGemini.mockReset();
    mockCreateAdminSupabaseClient.mockClear();

    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockGetOwnedPracticeAttempt.mockResolvedValue(createSampleAttempt());
    mockGetSpeakingEvaluationForAttempt.mockResolvedValue(null);
    mockGetPracticeAttemptEvaluationContext.mockResolvedValue({
      category: "technical_interview",
      languageMode: "en-IN",
    });
    mockEvaluateTranscriptWithGemini.mockResolvedValue(createSampleGeminiOutput());
    mockSaveSpeakingEvaluation.mockResolvedValue(createSampleSavedRow());

    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it("evaluates an anonymous guest user's stored transcript and returns 201", async () => {
    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.attemptId).toBe(ATTEMPT_ID);
    expect(body.data.evaluation.id).toBe(EVALUATION_ID);
    expect(body.data.evaluation.overall_score).toBe(81);
    expect(body.data.evaluation.suggestions).toEqual([
      "Add one measurable outcome or user benefit.",
    ]);
    expect(mockSaveSpeakingEvaluation).toHaveBeenCalledTimes(1);
    expect(mockApplyToResponse).toHaveBeenCalledTimes(1);
  });

  it("evaluates an upgraded authenticated user's owned attempt", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false, email: "student@example.com" } },
      error: null,
    });

    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.success).toBe(true);
    expect(mockGetOwnedPracticeAttempt).toHaveBeenCalledWith(
      expect.anything(),
      USER_ID,
      ATTEMPT_ID,
    );
  });

  it("returns 401 when unauthenticated or session expired", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    const { POST } = await import("@/app/api/evaluation/route");
    const unauthRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const unauthBody = await unauthRes.json();

    expect(unauthRes.status).toBe(401);
    expect(unauthBody.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);

    mockHasAuthCookies = true;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthApiError("Invalid JWT", 401, "bad_jwt"),
    });

    const expiredRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const expiredBody = await expiredRes.json();

    expect(expiredRes.status).toBe(401);
    expect(expiredBody.error.code).toBe(ERROR_CODES.SESSION_EXPIRED);
  });

  it("returns 400 for malformed JSON or invalid attemptId", async () => {
    const { POST } = await import("@/app/api/evaluation/route");

    const invalidJsonRes = await POST(buildJsonRequest("{bad json"));
    expect(invalidJsonRes.status).toBe(400);
    expect((await invalidJsonRes.json()).error.code).toBe(ERROR_CODES.INVALID_JSON);

    const invalidUuidRes = await POST(buildJsonRequest({ attemptId: "not-a-uuid" }));
    expect(invalidUuidRes.status).toBe(400);
    expect((await invalidUuidRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("returns 404 when attempt is missing or belongs to another user", async () => {
    mockGetOwnedPracticeAttempt.mockRejectedValue(
      new AppError(
        ERROR_CODES.NOT_FOUND,
        "Practice attempt not found for the current user.",
        404,
      ),
    );

    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(mockEvaluateTranscriptWithGemini).not.toHaveBeenCalled();
  });

  it("returns 409 for already evaluated attempts without calling Gemini", async () => {
    mockGetSpeakingEvaluationForAttempt.mockResolvedValue(createSampleSavedRow());

    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe(ERROR_CODES.EVALUATION_ALREADY_EXISTS);
    expect(mockEvaluateTranscriptWithGemini).not.toHaveBeenCalled();
  });

  it("returns 400 when stored transcript is empty or too short", async () => {
    mockGetOwnedPracticeAttempt.mockResolvedValue(
      createSampleAttempt({ transcript: "   " }),
    );

    const { POST } = await import("@/app/api/evaluation/route");
    const emptyRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    expect(emptyRes.status).toBe(400);
    expect((await emptyRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    mockGetOwnedPracticeAttempt.mockResolvedValue(
      createSampleAttempt({ transcript: "Yes okay" }),
    );
    const shortRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    expect(shortRes.status).toBe(400);
    expect((await shortRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(mockEvaluateTranscriptWithGemini).not.toHaveBeenCalled();
  });

  it("returns 503 CONFIGURATION_ERROR when GEMINI_API_KEY is missing", async () => {
    delete process.env.GEMINI_API_KEY;

    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error.code).toBe(ERROR_CODES.CONFIGURATION_ERROR);
  });

  it("propagates Gemini timeout (504), unavailable (503), and invalid response (502)", async () => {
    const { POST } = await import("@/app/api/evaluation/route");

    mockEvaluateTranscriptWithGemini.mockRejectedValueOnce(
      new ExternalServiceError(
        ERROR_CODES.EVALUATION_TIMEOUT,
        "Speaking evaluation timed out. Please try again.",
        504,
      ),
    );
    const timeoutRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    expect(timeoutRes.status).toBe(504);
    expect((await timeoutRes.json()).error.code).toBe(ERROR_CODES.EVALUATION_TIMEOUT);

    mockEvaluateTranscriptWithGemini.mockRejectedValueOnce(
      new ExternalServiceError(
        ERROR_CODES.EVALUATION_UNAVAILABLE,
        "AI speaking evaluation service is temporarily unavailable.",
        503,
      ),
    );
    const unavailRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    expect(unavailRes.status).toBe(503);
    expect((await unavailRes.json()).error.code).toBe(ERROR_CODES.EVALUATION_UNAVAILABLE);

    mockEvaluateTranscriptWithGemini.mockRejectedValueOnce(
      new ExternalServiceError(
        ERROR_CODES.EVALUATION_INVALID_RESPONSE,
        "AI evaluation provider returned malformed JSON.",
        502,
      ),
    );
    const invalidRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    expect(invalidRes.status).toBe(502);
    expect((await invalidRes.json()).error.code).toBe(
      ERROR_CODES.EVALUATION_INVALID_RESPONSE,
    );
  });

  it("returns 503 DATABASE_UNAVAILABLE when persisting the evaluation fails", async () => {
    mockSaveSpeakingEvaluation.mockRejectedValue(
      new ExternalServiceError(
        ERROR_CODES.DATABASE_UNAVAILABLE,
        "Unable to save speaking evaluation.",
        503,
      ),
    );

    const { POST } = await import("@/app/api/evaluation/route");
    const response = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error.code).toBe(ERROR_CODES.DATABASE_UNAVAILABLE);
  });

  it("enforces rate limiting with 429 and Retry-After header", async () => {
    const { POST } = await import("@/app/api/evaluation/route");
    const headers = { "x-forwarded-for": "203.0.113.42" };

    for (let i = 0; i < 10; i++) {
      const okRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }, headers));
      expect(okRes.status).toBe(201);
    }

    const limitedRes = await POST(buildJsonRequest({ attemptId: ATTEMPT_ID }, headers));
    const limitedBody = await limitedRes.json();

    expect(limitedRes.status).toBe(429);
    expect(limitedBody.error.code).toBe(ERROR_CODES.RATE_LIMITED);
    expect(limitedRes.headers.get("Retry-After")).toBeTruthy();
  });

  it("validates, persists, and forwards liveInsights to Gemini, and reuses persisted insights on retry", async () => {
    const validInsights = {
      schemaVersion: 1,
      estimatedWpm: 142,
      isWpmEstimate: false,
      pace: "Natural",
      fillerCount: 1,
      fillerBreakdown: [{ word: "um", count: 1 }],
      shortPauseCount: 2,
      longPauseCount: 0,
      wordCount: 28,
      durationSeconds: 12,
      coachingHintCount: 0,
      coachingCategories: [],
      coachingEvents: [],
      availability: "full",
    };

    const { POST } = await import("@/app/api/evaluation/route");
    const okRes = await POST(
      buildJsonRequest({ attemptId: ATTEMPT_ID, liveInsights: validInsights }),
    );
    expect(okRes.status).toBe(201);
    expect(mockSaveAttemptLiveInsights).toHaveBeenCalledWith(
      { admin: true },
      USER_ID,
      ATTEMPT_ID,
      expect.objectContaining({ estimatedWpm: 142, pace: "Natural" }),
    );
    expect(mockEvaluateTranscriptWithGemini).toHaveBeenCalledWith(
      expect.objectContaining({
        liveInsights: expect.objectContaining({ estimatedWpm: 142 }),
      }),
    );

    // Invalid liveInsights returns 400
    const badRes = await POST(
      buildJsonRequest({
        attemptId: ATTEMPT_ID,
        liveInsights: { schemaVersion: 1, estimatedWpm: 9999 },
      }),
    );
    expect(badRes.status).toBe(400);
    expect((await badRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });
});

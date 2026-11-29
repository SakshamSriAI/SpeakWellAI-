import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const GUEST_USER_ID = "11111111-1111-4111-8111-111111111111";
const AUTH_USER_ID = "99999999-9999-4999-8999-999999999999";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const QUESTION_ID = "55555555-5555-4555-8555-555555555555";
const ATTEMPT_1_ID = "33333333-3333-4333-8333-333333333333";
const ATTEMPT_2_ID = "44444444-4444-4444-8444-444444444444";
const EVALUATION_ID = "66666666-6666-4666-8666-666666666666";

const mockGetUser = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockFrom = vi.fn();

const mockEvaluateTranscriptWithGemini = vi.fn();
const mockTranscribeAudioWithDeepgram = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn();

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
        signOut: mockSignOut,
      },
      from: mockFrom,
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: mockCreateAdminSupabaseClient,
}));

vi.mock("@/lib/services/deepgram.service", () => ({
  transcribeAudioWithDeepgram: mockTranscribeAudioWithDeepgram,
}));

vi.mock("@/lib/services/gemini.service", () => ({
  evaluateTranscriptWithGemini: mockEvaluateTranscriptWithGemini,
}));

function buildJsonRequest(
  url: string,
  method: "GET" | "POST",
  body?: unknown,
): NextRequest {
  return new NextRequest(url, {
    method,
    ...(body !== undefined
      ? {
          body: JSON.stringify(body),
          headers: { "content-type": "application/json" },
        }
      : {}),
  });
}

function createChainableQuery(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {
    select: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    update: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    in: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => result),
    single: vi.fn(async () => result),
    then: (
      onFulfilled?: (value: { data: unknown; error: unknown }) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(result).then(onFulfilled, onRejected),
  };
  return chain;
}

describe("Phase 5 Practice Session Engine APIs", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test_key",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test_key",
      DEEPGRAM_API_KEY: "dg-test-key",
      GEMINI_API_KEY: "gemini-test-key",
    };

    mockHasAuthCookies = true;
    mockGetUser.mockReset();
    mockSignOut.mockReset();
    mockApplyToResponse.mockClear();
    mockFrom.mockReset();
    mockEvaluateTranscriptWithGemini.mockReset();
    mockTranscribeAudioWithDeepgram.mockReset();
    mockCreateAdminSupabaseClient.mockReset();

    mockGetUser.mockResolvedValue({
      data: { user: { id: GUEST_USER_ID, is_anonymous: true } },
      error: null,
    });

    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it("creates a practice session for an anonymous guest user and updates language preference", async () => {
    const profileRow = {
      id: GUEST_USER_ID,
      display_name: null,
      preferred_language: "en-IN",
      english_proficiency_level: null,
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
    };
    const updatedProfileRow = { ...profileRow, preferred_language: "hinglish" };
    const sessionRow = {
      id: SESSION_ID,
      user_id: GUEST_USER_ID,
      category: "hr_interview",
      status: "in_progress",
      started_at: "2026-11-29T00:00:00.000Z",
      completed_at: null,
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
    };
    const questionRow = {
      id: QUESTION_ID,
      category: "hr_interview",
      difficulty: "beginner",
      question_text: "Tell me about yourself and your key strengths.",
      language: "hinglish",
      is_active: true,
      created_at: "2026-11-29T00:00:00.000Z",
    };

    let profileCalls = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        profileCalls += 1;
        return createChainableQuery({
          data: profileCalls === 1 ? profileRow : updatedProfileRow,
          error: null,
        });
      }
      if (table === "practice_sessions") {
        return createChainableQuery({ data: sessionRow, error: null });
      }
      if (table === "practice_questions") {
        return createChainableQuery({ data: [questionRow], error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { POST } = await import("@/app/api/practice/sessions/route");
    const response = await POST(
      buildJsonRequest("http://localhost:3000/api/practice/sessions", "POST", {
        category: "hr_interview",
        difficulty: "beginner",
        language: "hinglish",
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.session.id).toBe(SESSION_ID);
    expect(body.data.session.status).toBe("in_progress");
    expect(body.data.language).toBe("hinglish");
    expect(body.data.suggestedQuestion.id).toBe(QUESTION_ID);
    expect(body.data.session).not.toHaveProperty("user_id");
  });

  it("creates a practice session for an authenticated user and rejects invalid categories", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: AUTH_USER_ID, is_anonymous: false, email: "user@example.com" } },
      error: null,
    });

    const sessionRow = {
      id: SESSION_ID,
      user_id: AUTH_USER_ID,
      category: "technical_interview",
      status: "in_progress",
      started_at: "2026-11-29T00:00:00.000Z",
      completed_at: null,
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
    };

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return createChainableQuery({
          data: {
            id: AUTH_USER_ID,
            display_name: "Aarav",
            preferred_language: "en-IN",
            english_proficiency_level: "intermediate",
            created_at: "2026-11-29T00:00:00.000Z",
            updated_at: "2026-11-29T00:00:00.000Z",
          },
          error: null,
        });
      }
      if (table === "practice_sessions") {
        return createChainableQuery({ data: sessionRow, error: null });
      }
      if (table === "practice_questions") {
        return createChainableQuery({ data: [], error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { POST } = await import("@/app/api/practice/sessions/route");

    const invalidRes = await POST(
      buildJsonRequest("http://localhost:3000/api/practice/sessions", "POST", {
        category: "invalid_category",
      }),
    );
    expect(invalidRes.status).toBe(400);
    expect((await invalidRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const validRes = await POST(
      buildJsonRequest("http://localhost:3000/api/practice/sessions", "POST", {
        category: "technical_interview",
      }),
    );
    const validBody = await validRes.json();

    expect(validRes.status).toBe(201);
    expect(validBody.data.session.category).toBe("technical_interview");
    expect(validBody.data.suggestedQuestion).toBeNull();
  });

  it("retrieves filtered active questions and handles empty results gracefully", async () => {
    const activeQuestion = {
      id: QUESTION_ID,
      category: "college_viva",
      difficulty: "intermediate",
      question_text: "Explain the architecture of your final-year project.",
      language: "en-IN",
      is_active: true,
      created_at: "2026-11-29T00:00:00.000Z",
    };

    let emptyMode = false;
    mockFrom.mockImplementation((table: string) => {
      expect(table).toBe("practice_questions");
      return createChainableQuery({
        data: emptyMode ? [] : [activeQuestion],
        error: null,
      });
    });

    const { GET } = await import("@/app/api/practice/questions/route");

    const res = await GET(
      buildJsonRequest(
        "http://localhost:3000/api/practice/questions?category=college_viva&difficulty=intermediate&language=en-IN&limit=5",
        "GET",
      ),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.count).toBe(1);
    expect(body.data.questions[0]).toEqual({
      id: QUESTION_ID,
      category: "college_viva",
      difficulty: "intermediate",
      question_text: "Explain the architecture of your final-year project.",
      language: "en-IN",
    });
    expect(body.data.questions[0]).not.toHaveProperty("is_active");

    emptyMode = true;
    const emptyRes = await GET(
      buildJsonRequest(
        "http://localhost:3000/api/practice/questions?category=presentation&language=hi-IN",
        "GET",
      ),
    );
    const emptyBody = await emptyRes.json();

    expect(emptyRes.status).toBe(200);
    expect(emptyBody.data).toEqual({ questions: [], count: 0 });
  });

  it("creates sequential multiple attempts in an active session and handles concurrent numbering collisions", async () => {
    const activeSession = {
      id: SESSION_ID,
      user_id: GUEST_USER_ID,
      category: "technical_interview",
      status: "in_progress",
      started_at: "2026-11-29T00:00:00.000Z",
      completed_at: null,
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
    };
    const questionRow = {
      id: QUESTION_ID,
      category: "technical_interview",
      difficulty: "beginner",
      question_text: "Explain REST vs GraphQL.",
      language: "en-IN",
      is_active: true,
      created_at: "2026-11-29T00:00:00.000Z",
    };

    let attemptReadCount = 0;
    let attemptInsertCount = 0;

    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({ data: activeSession, error: null });
      }
      if (table === "practice_questions") {
        return createChainableQuery({ data: questionRow, error: null });
      }
      if (table === "practice_attempts") {
        const chain: Record<string, unknown> = {
          select: vi.fn(() => chain),
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => {
                attemptInsertCount += 1;
                if (attemptInsertCount === 2) {
                  return { data: null, error: { code: "23505", message: "duplicate" } };
                }
                const isFirst = attemptInsertCount === 1;
                return {
                  data: {
                    id: isFirst ? ATTEMPT_1_ID : ATTEMPT_2_ID,
                    session_id: SESSION_ID,
                    user_id: GUEST_USER_ID,
                    question_id: isFirst ? QUESTION_ID : null,
                    prompt_text: isFirst
                      ? questionRow.question_text
                      : "Follow-up: How do you handle caching?",
                    transcript: "",
                    transcript_language: null,
                    attempt_number: isFirst ? 1 : 2,
                    duration_seconds: null,
                    created_at: "2026-11-29T00:01:00.000Z",
                  },
                  error: null,
                };
              }),
            })),
          })),
          eq: vi.fn(() => chain),
          order: vi.fn(() => chain),
          limit: vi.fn(() => chain),
          maybeSingle: vi.fn(async () => {
            attemptReadCount += 1;
            return {
              data: attemptReadCount === 1 ? null : { attempt_number: 1 },
              error: null,
            };
          }),
        };
        return chain;
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { POST } = await import("@/app/api/practice/attempts/route");

    const res1 = await POST(
      buildJsonRequest("http://localhost:3000/api/practice/attempts", "POST", {
        sessionId: SESSION_ID,
        questionId: QUESTION_ID,
      }),
    );
    const body1 = await res1.json();

    expect(res1.status).toBe(201);
    expect(body1.data.attempt.id).toBe(ATTEMPT_1_ID);
    expect(body1.data.attempt.attempt_number).toBe(1);
    expect(body1.data.attempt.prompt_text).toBe("Explain REST vs GraphQL.");

    const res2 = await POST(
      buildJsonRequest("http://localhost:3000/api/practice/attempts", "POST", {
        sessionId: SESSION_ID,
        promptText: "Follow-up: How do you handle caching?",
      }),
    );
    const body2 = await res2.json();

    expect(res2.status).toBe(201);
    expect(body2.data.attempt.id).toBe(ATTEMPT_2_ID);
    expect(body2.data.attempt.attempt_number).toBe(2);
    expect(attemptInsertCount).toBe(3); // 1st succeeded, 2nd collided (23505), 3rd retry succeeded
  });

  it("blocks accessing another user's session and blocks attempts in completed sessions", async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({ data: null, error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { GET: getSessionDetail } = await import(
      "@/app/api/practice/sessions/[sessionId]/route"
    );
    const foreignRes = await getSessionDetail(
      buildJsonRequest(`http://localhost:3000/api/practice/sessions/${SESSION_ID}`, "GET"),
      { params: Promise.resolve({ sessionId: SESSION_ID }) },
    );
    expect(foreignRes.status).toBe(404);
    expect((await foreignRes.json()).error.code).toBe(ERROR_CODES.NOT_FOUND);

    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({
          data: {
            id: SESSION_ID,
            user_id: GUEST_USER_ID,
            category: "hr_interview",
            status: "completed",
            started_at: "2026-11-29T00:00:00.000Z",
            completed_at: "2026-11-29T00:05:00.000Z",
            created_at: "2026-11-29T00:00:00.000Z",
            updated_at: "2026-11-29T00:05:00.000Z",
          },
          error: null,
        });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { POST: createAttempt } = await import("@/app/api/practice/attempts/route");
    const completedRes = await createAttempt(
      buildJsonRequest("http://localhost:3000/api/practice/attempts", "POST", {
        sessionId: SESSION_ID,
        promptText: "Tell me about yourself.",
      }),
    );
    expect(completedRes.status).toBe(409);
    expect((await completedRes.json()).error.code).toBe(
      ERROR_CODES.SESSION_ALREADY_COMPLETED,
    );
  });

  it("completes an active session and rejects duplicate completion", async () => {
    let status: "in_progress" | "completed" = "in_progress";

    mockFrom.mockImplementation((table: string) => {
      expect(table).toBe("practice_sessions");
      const baseRow = {
        id: SESSION_ID,
        user_id: GUEST_USER_ID,
        category: "presentation",
        status,
        started_at: "2026-11-29T00:00:00.000Z",
        completed_at: status === "completed" ? "2026-11-29T00:10:00.000Z" : null,
        created_at: "2026-11-29T00:00:00.000Z",
        updated_at: "2026-11-29T00:00:00.000Z",
      };
      const chain = createChainableQuery({ data: baseRow, error: null });
      chain.update = vi.fn(() => {
        status = "completed";
        return createChainableQuery({
          data: {
            ...baseRow,
            status: "completed",
            completed_at: "2026-11-29T00:10:00.000Z",
          },
          error: null,
        });
      });
      return chain;
    });

    const { POST: completeSession } = await import(
      "@/app/api/practice/sessions/[sessionId]/complete/route"
    );

    const firstRes = await completeSession(
      buildJsonRequest(
        `http://localhost:3000/api/practice/sessions/${SESSION_ID}/complete`,
        "POST",
      ),
      { params: Promise.resolve({ sessionId: SESSION_ID }) },
    );
    const firstBody = await firstRes.json();

    expect(firstRes.status).toBe(200);
    expect(firstBody.data.session.status).toBe("completed");
    expect(firstBody.data.session.completed_at).toBeTruthy();

    const secondRes = await completeSession(
      buildJsonRequest(
        `http://localhost:3000/api/practice/sessions/${SESSION_ID}/complete`,
        "POST",
      ),
      { params: Promise.resolve({ sessionId: SESSION_ID }) },
    );
    expect(secondRes.status).toBe(409);
    expect((await secondRes.json()).error.code).toBe(
      ERROR_CODES.SESSION_ALREADY_COMPLETED,
    );
  });

  it("retrieves session history, empty history, and session detail with attempt evaluations", async () => {
    const { GET: listSessions } = await import("@/app/api/practice/sessions/route");

    mockFrom.mockImplementationOnce(() => createChainableQuery({ data: [], error: null }));
    const emptyHistoryRes = await listSessions(
      buildJsonRequest("http://localhost:3000/api/practice/sessions", "GET"),
    );
    expect(emptyHistoryRes.status).toBe(200);
    expect((await emptyHistoryRes.json()).data).toEqual({ sessions: [], count: 0 });

    const sessionRow = {
      id: SESSION_ID,
      user_id: GUEST_USER_ID,
      category: "workplace_communication",
      status: "completed",
      started_at: "2026-11-29T00:00:00.000Z",
      completed_at: "2026-11-29T00:05:00.000Z",
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:05:00.000Z",
    };
    const attemptRow = {
      id: ATTEMPT_1_ID,
      session_id: SESSION_ID,
      user_id: GUEST_USER_ID,
      question_id: QUESTION_ID,
      prompt_text: "Give a quick project status update to your manager.",
      transcript: "We completed the API routes and unit tests are passing today.",
      transcript_language: "en-IN",
      attempt_number: 1,
      duration_seconds: 18,
      created_at: "2026-11-29T00:01:00.000Z",
    };
    const evaluationRow = {
      id: EVALUATION_ID,
      attempt_id: ATTEMPT_1_ID,
      user_id: GUEST_USER_ID,
      overall_score: 85,
      confidence_score: 84,
      clarity_score: 88,
      grammar_score: 82,
      fluency_score: 85,
      vocabulary_score: 83,
      feedback_summary: "Concise and clear status update.",
      strengths: ["Direct and well-paced."],
      improvement_suggestions: ["Mention next milestone."],
      improved_example_response:
        "We completed the API routes today, all unit tests are passing, and next we will start integration testing.",
      created_at: "2026-11-29T00:02:00.000Z",
    };

    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({ data: [sessionRow], error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const historyRes = await listSessions(
      buildJsonRequest("http://localhost:3000/api/practice/sessions", "GET"),
    );
    const historyBody = await historyRes.json();
    expect(historyRes.status).toBe(200);
    expect(historyBody.data.count).toBe(1);
    expect(historyBody.data.sessions[0].id).toBe(SESSION_ID);

    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({ data: sessionRow, error: null });
      }
      if (table === "practice_attempts") {
        return createChainableQuery({ data: [attemptRow], error: null });
      }
      if (table === "speaking_evaluations") {
        return createChainableQuery({ data: [evaluationRow], error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { GET: getSessionDetail } = await import(
      "@/app/api/practice/sessions/[sessionId]/route"
    );
    const detailRes = await getSessionDetail(
      buildJsonRequest(`http://localhost:3000/api/practice/sessions/${SESSION_ID}`, "GET"),
      { params: Promise.resolve({ sessionId: SESSION_ID }) },
    );
    const detailBody = await detailRes.json();

    expect(detailRes.status).toBe(200);
    expect(detailBody.data.session.id).toBe(SESSION_ID);
    expect(detailBody.data.attempts).toHaveLength(1);
    expect(detailBody.data.attempts[0].evaluation.id).toBe(EVALUATION_ID);
    expect(detailBody.data.attempts[0].evaluation.overall_score).toBe(85);
  });

  it("connects session/attempt creation with existing /api/transcription and /api/evaluation contracts", async () => {
    const sessionRow = {
      id: SESSION_ID,
      user_id: GUEST_USER_ID,
      category: "technical_interview",
      status: "in_progress",
      started_at: "2026-11-29T00:00:00.000Z",
      completed_at: null,
      created_at: "2026-11-29T00:00:00.000Z",
      updated_at: "2026-11-29T00:00:00.000Z",
    };
    const attemptRow = {
      id: ATTEMPT_1_ID,
      session_id: SESSION_ID,
      user_id: GUEST_USER_ID,
      question_id: QUESTION_ID,
      prompt_text: "Explain how you debugged a tough bug.",
      transcript: "",
      transcript_language: null,
      attempt_number: 1,
      duration_seconds: null,
      created_at: "2026-11-29T00:01:00.000Z",
    };
    const transcribedAttemptRow = {
      ...attemptRow,
      transcript:
        "I checked the server logs, reproduced the bug locally, and added a unit test.",
      transcript_language: "en-IN",
      duration_seconds: 15,
    };
    const savedEvaluationRow = {
      id: EVALUATION_ID,
      attempt_id: ATTEMPT_1_ID,
      user_id: GUEST_USER_ID,
      overall_score: 83,
      confidence_score: 84,
      clarity_score: 85,
      grammar_score: 80,
      fluency_score: 82,
      vocabulary_score: 81,
      feedback_summary: "Clear debugging workflow.",
      strengths: ["Logical step-by-step explanation."],
      improvement_suggestions: ["Mention the root cause briefly."],
      improved_example_response:
        "I reproduced the issue locally, inspected the server logs to find the root cause, fixed it, and added a regression test.",
      created_at: "2026-11-29T00:02:00.000Z",
    };

    let currentAttempt: typeof attemptRow | typeof transcribedAttemptRow = attemptRow;
    mockFrom.mockImplementation((table: string) => {
      if (table === "practice_sessions") {
        return createChainableQuery({ data: sessionRow, error: null });
      }
      if (table === "profiles") {
        return createChainableQuery({
          data: {
            id: GUEST_USER_ID,
            display_name: null,
            preferred_language: "en-IN",
            english_proficiency_level: null,
            created_at: "2026-11-29T00:00:00.000Z",
            updated_at: "2026-11-29T00:00:00.000Z",
          },
          error: null,
        });
      }
      if (table === "practice_attempts") {
        const chain = createChainableQuery({ data: currentAttempt, error: null });
        chain.update = vi.fn(() => {
          currentAttempt = transcribedAttemptRow;
          return createChainableQuery({ data: transcribedAttemptRow, error: null });
        });
        return chain;
      }
      if (table === "speaking_evaluations") {
        return createChainableQuery({ data: null, error: null });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    mockTranscribeAudioWithDeepgram.mockResolvedValue({
      transcript: transcribedAttemptRow.transcript,
      requestedLanguageMode: "en-IN",
      detectedLanguage: "en-IN",
      durationSeconds: 15,
      confidence: 0.94,
      isEmptySpeech: false,
      isLowConfidence: false,
      words: [],
    });
    mockEvaluateTranscriptWithGemini.mockResolvedValue({
      overall_score: 83,
      confidence_score: 84,
      clarity_score: 85,
      grammar_score: 80,
      fluency_score: 82,
      vocabulary_score: 81,
      feedback_summary: savedEvaluationRow.feedback_summary,
      strengths: savedEvaluationRow.strengths,
      suggestions: savedEvaluationRow.improvement_suggestions,
      improved_response: savedEvaluationRow.improved_example_response,
    });
    mockCreateAdminSupabaseClient.mockReturnValue({
      from: vi.fn(() => createChainableQuery({ data: savedEvaluationRow, error: null })),
    });

    const { POST: transcribePost } = await import("@/app/api/transcription/route");
    const formData = new FormData();
    formData.append(
      "audio",
      new File([new Uint8Array([1, 2, 3, 4])], "answer.webm", { type: "audio/webm" }),
    );
    formData.append("attemptId", ATTEMPT_1_ID);
    formData.append("languageMode", "en-IN");

    const transcribeRes = await transcribePost(
      new NextRequest("http://localhost:3000/api/transcription", {
        method: "POST",
        body: formData,
      }),
    );
    expect(transcribeRes.status).toBe(200);

    const { POST: evaluatePost } = await import("@/app/api/evaluation/route");
    const evaluateRes = await evaluatePost(
      buildJsonRequest("http://localhost:3000/api/evaluation", "POST", {
        attemptId: ATTEMPT_1_ID,
      }),
    );
    const evaluateBody = await evaluateRes.json();

    expect(evaluateRes.status).toBe(201);
    expect(evaluateBody.data.attemptId).toBe(ATTEMPT_1_ID);
    expect(evaluateBody.data.evaluation.overall_score).toBe(83);
  });
});

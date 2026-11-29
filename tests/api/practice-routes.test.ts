import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";
const QUESTION_ID = "33333333-3333-4333-8333-333333333333";
const ATTEMPT_1_ID = "44444444-4444-4444-8444-444444444444";
const ATTEMPT_2_ID = "55555555-5555-4555-8555-555555555555";

const mockGetUser = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);

const mockListActiveQuestions = vi.fn();
const mockMapPracticeQuestionToItem = vi.fn((row) => ({
  id: row.id,
  category: row.category,
  difficulty: row.difficulty,
  question_text: row.question_text,
  language: row.language,
}));
const mockStartPracticeSession = vi.fn();
const mockListUserPracticeSessionHistory = vi.fn();
const mockGetOwnedPracticeSessionDetail = vi.fn();
const mockCreateNextPracticeAttempt = vi.fn();
const mockCompletePracticeSession = vi.fn();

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

vi.mock("@/lib/services/practice.service", () => ({
  listActiveQuestions: mockListActiveQuestions,
  mapPracticeQuestionToItem: mockMapPracticeQuestionToItem,
  startPracticeSession: mockStartPracticeSession,
  listUserPracticeSessionHistory: mockListUserPracticeSessionHistory,
  getOwnedPracticeSessionDetail: mockGetOwnedPracticeSessionDetail,
  createNextPracticeAttempt: mockCreateNextPracticeAttempt,
  completePracticeSession: mockCompletePracticeSession,
}));

describe("Practice API routes", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("GET /api/practice/questions", () => {
    it("rejects unauthenticated requests with 401 and standard error envelope", async () => {
      mockHasAuthCookies = false;
      mockGetUser.mockResolvedValueOnce({
        data: { user: null },
        error: new AuthSessionMissingError(),
      });

      const { GET } = await import("@/app/api/practice/questions/route");
      const res = await GET(new NextRequest("http://localhost:3000/api/practice/questions"));
      const body = await res.json();

      expect(res.status).toBe(401);
      expect(body).toEqual({
        success: false,
        data: null,
        error: {
          code: ERROR_CODES.UNAUTHENTICATED,
          message: expect.any(String),
        },
      });
    });

    it("rejects invalid query parameters with 400", async () => {
      const { GET } = await import("@/app/api/practice/questions/route");
      const res = await GET(
        new NextRequest("http://localhost:3000/api/practice/questions?category=invalid_cat"),
      );
      const body = await res.json();

      expect(res.status).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });

    it("returns filtered active practice questions for authenticated guest", async () => {
      mockListActiveQuestions.mockResolvedValueOnce([
        {
          id: QUESTION_ID,
          category: "college_viva",
          difficulty: "beginner",
          question_text: "Explain the main idea behind your recent project.",
          language: "en-IN",
        },
      ]);

      const { GET } = await import("@/app/api/practice/questions/route");
      const res = await GET(
        new NextRequest(
          "http://localhost:3000/api/practice/questions?category=college_viva&limit=5",
        ),
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.count).toBe(1);
      expect(body.data.questions[0].id).toBe(QUESTION_ID);
      expect(mockListActiveQuestions).toHaveBeenCalledWith(expect.anything(), {
        category: "college_viva",
        limit: 5,
      });
    });
  });

  describe("GET & POST /api/practice/sessions", () => {
    it("rejects unauthenticated POST with 401", async () => {
      mockHasAuthCookies = false;
      mockGetUser.mockResolvedValueOnce({
        data: { user: null },
        error: new AuthSessionMissingError(),
      });

      const { POST } = await import("@/app/api/practice/sessions/route");
      const res = await POST(
        new NextRequest("http://localhost:3000/api/practice/sessions", {
          method: "POST",
          body: JSON.stringify({ category: "college_viva" }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(res.status).toBe(401);
    });

    it("rejects invalid JSON and invalid payloads with 400", async () => {
      const { POST } = await import("@/app/api/practice/sessions/route");
      const badJsonRes = await POST(
        new NextRequest("http://localhost:3000/api/practice/sessions", {
          method: "POST",
          body: "{not-json",
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(badJsonRes.status).toBe(400);
      expect((await badJsonRes.json()).error.code).toBe(ERROR_CODES.INVALID_JSON);
    });

    it("creates a practice session (201) and lists session history (200)", async () => {
      mockStartPracticeSession.mockResolvedValueOnce({
        session: {
          id: SESSION_ID,
          category: "college_viva",
          status: "in_progress",
          started_at: "2026-11-29T09:40:00.000Z",
          completed_at: null,
          created_at: "2026-11-29T09:40:00.000Z",
          updated_at: "2026-11-29T09:40:00.000Z",
        },
        language: "en-IN",
        difficulty: null,
        suggestedQuestion: null,
      });

      const { POST, GET } = await import("@/app/api/practice/sessions/route");
      const createRes = await POST(
        new NextRequest("http://localhost:3000/api/practice/sessions", {
          method: "POST",
          body: JSON.stringify({ category: "college_viva", language: "en-IN" }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      const createBody = await createRes.json();

      expect(createRes.status).toBe(201);
      expect(createBody.success).toBe(true);
      expect(createBody.data.session.id).toBe(SESSION_ID);

      mockListUserPracticeSessionHistory.mockResolvedValueOnce([createBody.data.session]);
      const listRes = await GET(
        new NextRequest("http://localhost:3000/api/practice/sessions?status=in_progress"),
      );
      const listBody = await listRes.json();

      expect(listRes.status).toBe(200);
      expect(listBody.data.count).toBe(1);
    });
  });

  describe("GET /api/practice/sessions/[sessionId]", () => {
    it("returns 404 when session is non-existent or not owned by user", async () => {
      mockGetOwnedPracticeSessionDetail.mockRejectedValueOnce(
        new AppError(ERROR_CODES.NOT_FOUND, "Practice session not found.", 404),
      );

      const { GET } = await import("@/app/api/practice/sessions/[sessionId]/route");
      const res = await GET(
        new NextRequest(`http://localhost:3000/api/practice/sessions/${SESSION_ID}`),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      const body = await res.json();

      expect(res.status).toBe(404);
      expect(body.error.code).toBe(ERROR_CODES.NOT_FOUND);
    });

    it("returns session details and both attempts for comparison", async () => {
      mockGetOwnedPracticeSessionDetail.mockResolvedValueOnce({
        session: {
          id: SESSION_ID,
          category: "college_viva",
          status: "in_progress",
          started_at: "2026-11-29T09:40:00.000Z",
          completed_at: null,
          created_at: "2026-11-29T09:40:00.000Z",
          updated_at: "2026-11-29T09:41:00.000Z",
        },
        attempts: [
          {
            id: ATTEMPT_1_ID,
            session_id: SESSION_ID,
            question_id: QUESTION_ID,
            prompt_text: "Explain the main idea behind your recent project.",
            transcript: "First attempt transcript",
            transcript_language: "en",
            attempt_number: 1,
            duration_seconds: 22,
            created_at: "2026-11-29T09:40:10.000Z",
            evaluation: null,
          },
          {
            id: ATTEMPT_2_ID,
            session_id: SESSION_ID,
            question_id: QUESTION_ID,
            prompt_text: "Explain the main idea behind your recent project.",
            transcript: "Second attempt transcript",
            transcript_language: "en",
            attempt_number: 2,
            duration_seconds: 18,
            created_at: "2026-11-29T09:41:00.000Z",
            evaluation: null,
          },
        ],
      });

      const { GET } = await import("@/app/api/practice/sessions/[sessionId]/route");
      const res = await GET(
        new NextRequest(`http://localhost:3000/api/practice/sessions/${SESSION_ID}`),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      const body = await res.json();

      expect(res.status).toBe(200);
      expect(body.data.attempts).toHaveLength(2);
      expect(body.data.attempts[0].attempt_number).toBe(1);
      expect(body.data.attempts[1].attempt_number).toBe(2);
    });
  });

  describe("POST /api/practice/sessions/[sessionId]/attempts", () => {
    it("rejects mismatched sessionId in body with 400", async () => {
      const { POST } = await import("@/app/api/practice/sessions/[sessionId]/attempts/route");
      const res = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/attempts`,
          {
            method: "POST",
            body: JSON.stringify({
              sessionId: "99999999-9999-4999-8999-999999999999",
              questionId: QUESTION_ID,
            }),
            headers: { "Content-Type": "application/json" },
          },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    });

    it("creates attempt 1 and attempt 2 in the same active session", async () => {
      mockCreateNextPracticeAttempt
        .mockResolvedValueOnce({
          id: ATTEMPT_1_ID,
          session_id: SESSION_ID,
          question_id: QUESTION_ID,
          prompt_text: "Explain the main idea behind your recent project.",
          transcript: "",
          transcript_language: null,
          attempt_number: 1,
          duration_seconds: null,
          created_at: "2026-11-29T09:40:10.000Z",
          evaluation: null,
        })
        .mockResolvedValueOnce({
          id: ATTEMPT_2_ID,
          session_id: SESSION_ID,
          question_id: QUESTION_ID,
          prompt_text: "Explain the main idea behind your recent project.",
          transcript: "",
          transcript_language: null,
          attempt_number: 2,
          duration_seconds: null,
          created_at: "2026-11-29T09:41:00.000Z",
          evaluation: null,
        });

      const { POST } = await import("@/app/api/practice/sessions/[sessionId]/attempts/route");

      const res1 = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/attempts`,
          {
            method: "POST",
            body: JSON.stringify({ questionId: QUESTION_ID }),
            headers: { "Content-Type": "application/json" },
          },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      expect(res1.status).toBe(201);
      expect((await res1.json()).data.attempt.attempt_number).toBe(1);

      const res2 = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/attempts`,
          {
            method: "POST",
            body: JSON.stringify({ questionId: QUESTION_ID }),
            headers: { "Content-Type": "application/json" },
          },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      expect(res2.status).toBe(201);
      expect((await res2.json()).data.attempt.attempt_number).toBe(2);
    });

    it("rejects creating an attempt in a completed session with 409", async () => {
      mockCreateNextPracticeAttempt.mockRejectedValueOnce(
        new AppError(
          ERROR_CODES.SESSION_ALREADY_COMPLETED,
          "Cannot create an attempt in a completed practice session.",
          409,
        ),
      );

      const { POST } = await import("@/app/api/practice/sessions/[sessionId]/attempts/route");
      const res = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/attempts`,
          {
            method: "POST",
            body: JSON.stringify({ questionId: QUESTION_ID }),
            headers: { "Content-Type": "application/json" },
          },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      const body = await res.json();

      expect(res.status).toBe(409);
      expect(body.error.code).toBe(ERROR_CODES.SESSION_ALREADY_COMPLETED);
    });
  });

  describe("POST /api/practice/sessions/[sessionId]/complete", () => {
    it("completes an active session (200) and rejects double completion (409)", async () => {
      mockCompletePracticeSession
        .mockResolvedValueOnce({
          id: SESSION_ID,
          category: "college_viva",
          status: "completed",
          started_at: "2026-11-29T09:40:00.000Z",
          completed_at: "2026-11-29T09:42:00.000Z",
          created_at: "2026-11-29T09:40:00.000Z",
          updated_at: "2026-11-29T09:42:00.000Z",
        })
        .mockRejectedValueOnce(
          new AppError(
            ERROR_CODES.SESSION_ALREADY_COMPLETED,
            "Practice session is already completed.",
            409,
          ),
        );

      const { POST } = await import("@/app/api/practice/sessions/[sessionId]/complete/route");
      const okRes = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/complete`,
          { method: "POST" },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      const okBody = await okRes.json();

      expect(okRes.status).toBe(200);
      expect(okBody.data.session.status).toBe("completed");

      const conflictRes = await POST(
        new NextRequest(
          `http://localhost:3000/api/practice/sessions/${SESSION_ID}/complete`,
          { method: "POST" },
        ),
        { params: Promise.resolve({ sessionId: SESSION_ID }) },
      );
      expect(conflictRes.status).toBe(409);
      expect((await conflictRes.json()).error.code).toBe(
        ERROR_CODES.SESSION_ALREADY_COMPLETED,
      );
    });
  });
});

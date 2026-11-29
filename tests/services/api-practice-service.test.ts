import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  apiPracticeService,
  resetSessionClientCache,
} from "@/lib/practice/api-practice-service";
import { mockPracticeService } from "@/lib/practice/mock-practice-service";
import { PracticeApiError } from "@/types/practice-ui";

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("apiPracticeService", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetSessionClientCache();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("initializes guest session, fetches questions, creates session & attempt, and evaluates recording", async () => {
    fetchMock
      // GET /api/session -> unauthenticated
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { authenticated: false, status: "unauthenticated", isGuest: false, canUpgrade: false, user: null },
          error: null,
        }),
      )
      // POST /api/session -> created
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              authenticated: true,
              status: "guest",
              isGuest: true,
              canUpgrade: true,
              user: { id: "u1", isAnonymous: true, email: null, authProvider: "anonymous", createdAt: "2026-11-29T00:00:00Z" },
              created: true,
            },
            error: null,
          },
          201,
        ),
      )
      // GET /api/practice/questions
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            questions: [
              {
                id: "33333333-3333-4333-8333-333333333333",
                category: "college_viva",
                difficulty: "beginner",
                question_text: "Explain the main idea behind your recent project.",
                language: "en-IN",
              },
            ],
            count: 1,
          },
          error: null,
        }),
      )
      // POST /api/practice/sessions
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              session: {
                id: "22222222-2222-4222-8222-222222222222",
                category: "college_viva",
                status: "in_progress",
                started_at: "2026-11-29T00:00:00Z",
                completed_at: null,
                created_at: "2026-11-29T00:00:00Z",
                updated_at: "2026-11-29T00:00:00Z",
              },
              language: "en-IN",
              difficulty: null,
              suggestedQuestion: null,
            },
            error: null,
          },
          201,
        ),
      )
      // POST /api/practice/sessions/.../attempts
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              attempt: {
                id: "44444444-4444-4444-8444-444444444444",
                session_id: "22222222-2222-4222-8222-222222222222",
                question_id: "33333333-3333-4333-8333-333333333333",
                prompt_text: "Explain the main idea behind your recent project.",
                transcript: "",
                transcript_language: null,
                attempt_number: 1,
                duration_seconds: null,
                created_at: "2026-11-29T00:00:00Z",
                evaluation: null,
              },
            },
            error: null,
          },
          201,
        ),
      )
      // POST /api/transcription
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            attemptId: "44444444-4444-4444-8444-444444444444",
            transcription: {
              transcript: "Our project helps students practice speaking aloud.",
              requestedLanguageMode: "en-IN",
              detectedLanguage: "en",
              durationSeconds: 10,
              confidence: 0.95,
              isEmptySpeech: false,
              isLowConfidence: false,
              words: [],
            },
          },
          error: null,
        }),
      )
      // POST /api/evaluation
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              attemptId: "44444444-4444-4444-8444-444444444444",
              evaluation: {
                id: "55555555-5555-4555-8555-555555555555",
                attemptId: "44444444-4444-4444-8444-444444444444",
                overall_score: 80,
                confidence_score: 78,
                clarity_score: 84,
                grammar_score: 82,
                fluency_score: 76,
                vocabulary_score: 80,
                feedback_summary: "Clear explanation.",
                strengths: ["Concise opening"],
                suggestions: ["Add one concrete example"],
                improved_response: "Our project helps students build fluency through short daily practice.",
                created_at: "2026-11-29T00:00:05Z",
              },
            },
            error: null,
          },
          201,
        ),
      );

    const questions = await apiPracticeService.fetchQuestions("college-viva", "en-IN");
    expect(questions).toHaveLength(1);
    expect(questions[0].categoryId).toBe("college-viva");

    const session = await apiPracticeService.startSession({
      categoryId: "college-viva",
      languageMode: "en-IN",
    });
    expect(session.sessionId).toBe("22222222-2222-4222-8222-222222222222");

    const attempt = await apiPracticeService.createAttempt({
      sessionId: session.sessionId,
      questionId: questions[0].id,
      promptText: questions[0].prompt,
    });
    expect(attempt.attemptNumber).toBe(1);

    const result = await apiPracticeService.submitRecordingAndEvaluate({
      attemptId: attempt.attemptId,
      sessionId: session.sessionId,
      questionId: questions[0].id,
      attemptNumber: attempt.attemptNumber,
      languageMode: "en-IN",
      audio: {
        blob: new Blob(["audio-bytes"], { type: "audio/webm;codecs=opus" }),
        mimeType: "audio/webm;codecs=opus",
        durationSeconds: 10,
        objectUrl: "blob:http://localhost/1",
      },
    });

    expect(result.isDemoData).toBe(false);
    expect(result.scores?.overall).toBe(80);
    expect(result.fillerCount).toBeNull();
    expect(result.derivedWpm).toBe(42);
  });

  it("propagates RATE_LIMITED with Retry-After and rejects >10MB audio before upload", async () => {
    const bigBlob = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)], {
      type: "audio/webm",
    });

    await expect(
      apiPracticeService.submitRecordingAndEvaluate({
        attemptId: "44444444-4444-4444-8444-444444444444",
        sessionId: "22222222-2222-4222-8222-222222222222",
        questionId: "33333333-3333-4333-8333-333333333333",
        attemptNumber: 1,
        languageMode: "en-IN",
        audio: {
          blob: bigBlob,
          mimeType: "audio/webm",
          durationSeconds: 12,
          objectUrl: "blob:http://localhost/2",
        },
      }),
    ).rejects.toMatchObject({
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          data: null,
          error: { code: "RATE_LIMITED", message: "Too many requests." },
        },
        429,
        { "Retry-After": "15" },
      ),
    );

    await expect(apiPracticeService.completeSession("2222")).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      retryAfterSeconds: 15,
    } satisfies Partial<PracticeApiError>);
  });

  it("allows evaluation-only retry without retranscribing when /api/evaluation returns 504", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { authenticated: true, status: "guest", isGuest: true, canUpgrade: true, user: { id: "u1", isAnonymous: true, email: null, authProvider: "anonymous", createdAt: "2026-11-29T00:00:00Z" } },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            attemptId: "44444444-4444-4444-8444-444444444444",
            transcription: {
              transcript: "My project uses Next.js and Postgres.",
              requestedLanguageMode: "en-IN",
              detectedLanguage: "en",
              durationSeconds: 8,
              confidence: 0.96,
              isEmptySpeech: false,
              isLowConfidence: false,
              words: [],
            },
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: false,
            data: null,
            error: {
              code: "EVALUATION_TIMEOUT",
              message: "Speaking evaluation timed out. Please try again.",
            },
          },
          504,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              attemptId: "44444444-4444-4444-8444-444444444444",
              evaluation: {
                id: "55555555-5555-4555-8555-555555555555",
                attemptId: "44444444-4444-4444-8444-444444444444",
                overall_score: 82,
                confidence_score: 80,
                clarity_score: 85,
                grammar_score: 84,
                fluency_score: 79,
                vocabulary_score: 81,
                feedback_summary: "Clear and concise.",
                strengths: ["Direct answer"],
                suggestions: ["Add one metric"],
                improved_response: "My project uses Next.js and Postgres for fast query handling.",
                created_at: "2026-11-29T00:00:10Z",
              },
            },
            error: null,
          },
          201,
        ),
      );

    const transcribed = await apiPracticeService.transcribeAttempt({
      attemptId: "44444444-4444-4444-8444-444444444444",
      languageMode: "en-IN",
      audio: {
        blob: new Blob(["bytes"], { type: "audio/webm" }),
        mimeType: "audio/webm",
        durationSeconds: 8,
        objectUrl: "blob:http://localhost/3",
      },
    });

    await expect(
      apiPracticeService.evaluateAttempt({
        attemptId: transcribed.attemptId,
        sessionId: "22222222-2222-4222-8222-222222222222",
        questionId: "33333333-3333-4333-8333-333333333333",
        attemptNumber: 1,
        transcript: transcribed.transcript,
        durationSeconds: transcribed.durationSeconds,
        detectedLanguage: transcribed.detectedLanguage,
      }),
    ).rejects.toMatchObject({ code: "EVALUATION_TIMEOUT", status: 504 });

    const retried = await apiPracticeService.evaluateAttempt({
      attemptId: transcribed.attemptId,
      sessionId: "22222222-2222-4222-8222-222222222222",
      questionId: "33333333-3333-4333-8333-333333333333",
      attemptNumber: 1,
      transcript: transcribed.transcript,
      durationSeconds: transcribed.durationSeconds,
      detectedLanguage: transcribed.detectedLanguage,
    });

    expect(retried.scores?.overall).toBe(82);
    const transcriptionCalls = fetchMock.mock.calls.filter(
      (c) => String(c[0]) === "/api/transcription",
    );
    expect(transcriptionCalls).toHaveLength(1);
  });

  it("caches 429 cooldown on GET /api/session to prevent Strict Mode retry loops", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          data: null,
          error: {
            code: "RATE_LIMITED",
            message: "Too many requests. Please wait before trying again.",
          },
        },
        429,
        { "Retry-After": "8" },
      ),
    );

    await expect(apiPracticeService.ensureGuestSession()).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      retryAfterSeconds: 8,
    });

    // Immediate second call (e.g., Strict Mode remount) throws locally without hitting /api/session again
    await expect(apiPracticeService.ensureGuestSession()).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("maps workplace_communication category without falling back to HR Interview", () => {
    const byBackend = apiPracticeService.getCategoryById("workplace_communication");
    expect(byBackend.id).toBe("workplace-communication");
    expect(byBackend.title).toBe("Workplace Communication");

    const byUi = apiPracticeService.getCategoryById("workplace-communication");
    expect(byUi.backendCategory).toBe("workplace_communication");
  });

  it("lists recent sessions (normal, empty, and error states) via GET /api/practice/sessions", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            authenticated: true,
            status: "guest",
            isGuest: true,
            canUpgrade: true,
            user: {
              id: "u1",
              isAnonymous: true,
              email: null,
              authProvider: "anonymous",
              createdAt: "2026-11-29T00:00:00Z",
            },
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            sessions: [
              {
                id: "s1",
                category: "workplace_communication",
                status: "completed",
                started_at: "2026-11-29T09:00:00Z",
                completed_at: "2026-11-29T09:05:00Z",
                created_at: "2026-11-29T09:00:00Z",
                updated_at: "2026-11-29T09:05:00Z",
              },
              {
                id: "s2",
                category: "technical_interview",
                status: "in_progress",
                started_at: "2026-11-29T08:00:00Z",
                completed_at: null,
                created_at: "2026-11-29T08:00:00Z",
                updated_at: "2026-11-29T08:00:00Z",
              },
            ],
            count: 2,
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { sessions: [], count: 0 },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: false,
            data: null,
            error: { code: "RATE_LIMITED", message: "Too many requests." },
          },
          429,
          { "Retry-After": "6" },
        ),
      );

    const sessions = await apiPracticeService.listSessions(6);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({
      id: "s1",
      categoryId: "workplace-communication",
      categoryTitle: "Workplace Communication",
      status: "completed",
      attemptCount: null,
      overallScore: null,
      isDemoData: false,
    });
    expect(sessions[1].status).toBe("in_progress");
    expect(sessions[1].completedAt).toBeNull();

    const empty = await apiPracticeService.listSessions(6);
    expect(empty).toEqual([]);

    await expect(apiPracticeService.listSessions(6)).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
      retryAfterSeconds: 6,
    });
  });

  it("passes difficulty to fetchQuestions, startSession, and restores difficulty on getSessionDetail & listSessions", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            authenticated: true,
            status: "guest",
            isGuest: true,
            canUpgrade: true,
            user: {
              id: "u1",
              isAnonymous: true,
              email: null,
              authProvider: "anonymous",
              createdAt: "2026-11-29T00:00:00Z",
            },
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            questions: [
              {
                id: "q-adv",
                category: "technical_interview",
                difficulty: "advanced",
                question_text: "Design a rate limiter for distributed APIs.",
                language: "en-IN",
              },
            ],
            count: 1,
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            data: {
              session: {
                id: "s-adv",
                category: "technical_interview",
                difficulty: "advanced",
                status: "in_progress",
                started_at: "2026-11-29T10:00:00Z",
                completed_at: null,
                created_at: "2026-11-29T10:00:00Z",
                updated_at: "2026-11-29T10:00:00Z",
              },
              language: "en-IN",
              difficulty: "advanced",
              suggestedQuestion: null,
            },
            error: null,
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            session: {
              id: "s-adv",
              category: "technical_interview",
              difficulty: "advanced",
              status: "in_progress",
              started_at: "2026-11-29T10:00:00Z",
              completed_at: null,
              created_at: "2026-11-29T10:00:00Z",
              updated_at: "2026-11-29T10:00:00Z",
            },
            attempts: [
              {
                id: "a-1",
                session_id: "s-adv",
                question_id: "q-adv",
                prompt_text: "Design a rate limiter for distributed APIs.",
                transcript: "We can use token bucket.",
                transcript_language: "en",
                attempt_number: 1,
                duration_seconds: 15,
                created_at: "2026-11-29T10:01:00Z",
                evaluation: null,
              },
            ],
          },
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            sessions: [
              {
                id: "s-adv",
                category: "technical_interview",
                difficulty: "advanced",
                status: "in_progress",
                started_at: "2026-11-29T10:00:00Z",
                completed_at: null,
                created_at: "2026-11-29T10:00:00Z",
                updated_at: "2026-11-29T10:00:00Z",
              },
              {
                id: "s-legacy",
                category: "hr_interview",
                difficulty: null,
                status: "completed",
                started_at: "2026-11-28T10:00:00Z",
                completed_at: "2026-11-28T10:05:00Z",
                created_at: "2026-11-28T10:00:00Z",
                updated_at: "2026-11-28T10:05:00Z",
              },
            ],
            count: 2,
          },
          error: null,
        }),
      );

    const qs = await apiPracticeService.fetchQuestions(
      "technical-interview",
      "en-IN",
      "advanced",
    );
    expect(String(fetchMock.mock.calls[1][0])).toContain("difficulty=advanced");
    expect(qs[0].difficulty).toBe("advanced");

    const started = await apiPracticeService.startSession({
      categoryId: "technical-interview",
      languageMode: "en-IN",
      difficulty: "advanced",
    });
    expect(started.difficulty).toBe("advanced");
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toMatchObject({
      category: "technical_interview",
      language: "en-IN",
      difficulty: "advanced",
    });

    const detail = await apiPracticeService.getSessionDetail("s-adv");
    expect(detail.sessionDifficulty).toBe("advanced");

    const listed = await apiPracticeService.listSessions(6);
    expect(listed[0].difficulty).toBe("advanced");
    expect(listed[1].difficulty).toBeNull();

    // Mock service consistency
    const mockQs = await mockPracticeService.fetchQuestions(
      "college-viva",
      "en-IN",
      "advanced",
    );
    expect(mockQs[0].difficulty).toBe("advanced");
    const mockStarted = await mockPracticeService.startSession({
      categoryId: "college-viva",
      languageMode: "en-IN",
      difficulty: "intermediate",
    });
    expect(mockStarted.difficulty).toBe("intermediate");
  });
});

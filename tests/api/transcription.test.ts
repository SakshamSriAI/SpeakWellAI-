import { AuthApiError, AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";
import { MAX_AUDIO_UPLOAD_BYTES } from "@/lib/validations/transcription";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const ATTEMPT_ID = "33333333-3333-4333-8333-333333333333";

const mockGetUser = vi.fn();
const mockSignOut = vi.fn();
const mockGetOwnedPracticeAttempt = vi.fn();
const mockUpdatePracticeAttempt = vi.fn();
const mockTranscribeAudioWithDeepgram = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);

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
  getOwnedPracticeAttempt: mockGetOwnedPracticeAttempt,
  updatePracticeAttempt: mockUpdatePracticeAttempt,
}));

vi.mock("@/lib/services/deepgram.service", () => ({
  transcribeAudioWithDeepgram: mockTranscribeAudioWithDeepgram,
}));

function buildFormDataRequest(
  fields: Record<string, string | Blob>,
  headers?: Record<string, string>,
): NextRequest {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.append(key, value);
  }
  return new NextRequest("http://localhost:3000/api/transcription", {
    method: "POST",
    body: formData,
    headers,
  });
}

describe("POST /api/transcription", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      DEEPGRAM_API_KEY: "dg-secret-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("rejects unauthenticated and expired sessions with 401", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { POST } = await import("@/app/api/transcription/route");
    const unauthRes = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File(["bytes"], "clip.webm", { type: "audio/webm" }),
      }),
    );
    expect(unauthRes.status).toBe(401);
    expect((await unauthRes.json()).error.code).toBe(ERROR_CODES.UNAUTHENTICATED);

    mockHasAuthCookies = true;
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: new AuthApiError("Expired", 401, "session_expired"),
    });

    const expiredRes = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File(["bytes"], "clip.webm", { type: "audio/webm" }),
      }),
    );
    expect(expiredRes.status).toBe(401);
    expect((await expiredRes.json()).error.code).toBe(ERROR_CODES.SESSION_EXPIRED);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("returns 404 and skips Deepgram when attempt is missing or owned by another user", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    const { AppError } = await import("@/lib/utils/errors");
    mockGetOwnedPracticeAttempt.mockRejectedValue(
      new AppError(
        ERROR_CODES.NOT_FOUND,
        "Practice attempt not found for the current user.",
        404,
      ),
    );

    const { POST } = await import("@/app/api/transcription/route");
    const response = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File(["audio"], "clip.webm", { type: "audio/webm;codecs=opus" }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(mockTranscribeAudioWithDeepgram).not.toHaveBeenCalled();
  });

  it("validates MIME type, empty audio, oversized uploads, duration, and malformed requests", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });

    const { POST } = await import("@/app/api/transcription/route");

    // Non-multipart Content-Type
    const jsonRes = await POST(
      new NextRequest("http://localhost:3000/api/transcription", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(jsonRes.status).toBe(415);

    // Oversized Content-Length
    const tooLargeHeaderRes = await POST(
      new NextRequest("http://localhost:3000/api/transcription", {
        method: "POST",
        headers: {
          "content-type": "multipart/form-data; boundary=abc",
          "content-length": String(MAX_AUDIO_UPLOAD_BYTES + 2 * 1024 * 1024),
        },
        body: "x",
      }),
    );
    expect(tooLargeHeaderRes.status).toBe(413);

    // Empty audio file
    const emptyAudioRes = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File([""], "empty.webm", { type: "audio/webm" }),
      }),
    );
    expect(emptyAudioRes.status).toBe(400);

    // Unsupported MIME type
    const badMimeRes = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File(["text"], "notes.txt", { type: "text/plain" }),
      }),
    );
    expect(badMimeRes.status).toBe(415);

    // Invalid duration (> 180s)
    const badDurationRes = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        durationSeconds: "240",
        audio: new File(["audio"], "clip.wav", { type: "audio/wav" }),
      }),
    );
    expect(badDurationRes.status).toBe(400);
  });

  it("transcribes audio for guest and authenticated users and persists transcript to practice_attempts", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });
    mockGetOwnedPracticeAttempt.mockResolvedValue({ id: ATTEMPT_ID, user_id: USER_ID });
    mockTranscribeAudioWithDeepgram.mockResolvedValue({
      transcript: "I am preparing for campus placements.",
      requestedLanguageMode: "en-IN",
      detectedLanguage: "en-IN",
      durationSeconds: 12.6,
      confidence: 0.93,
      isEmptySpeech: false,
      isLowConfidence: false,
      words: [],
    });
    mockUpdatePracticeAttempt.mockResolvedValue({ id: ATTEMPT_ID });

    const { POST } = await import("@/app/api/transcription/route");
    const response = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        languageMode: "en-IN",
        durationSeconds: "12.5",
        audio: new File(["webm-bytes"], "speech.webm", {
          type: "audio/webm;codecs=opus",
        }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        attemptId: ATTEMPT_ID,
        transcription: {
          transcript: "I am preparing for campus placements.",
          requestedLanguageMode: "en-IN",
          detectedLanguage: "en-IN",
          durationSeconds: 12.6,
          confidence: 0.93,
          isEmptySpeech: false,
          isLowConfidence: false,
          words: [],
        },
      },
      error: null,
    });

    expect(mockUpdatePracticeAttempt).toHaveBeenCalledWith(
      expect.anything(),
      USER_ID,
      ATTEMPT_ID,
      {
        transcript: "I am preparing for campus placements.",
        duration_seconds: 13,
        transcript_language: "en-IN",
      },
    );
  });

  it("returns 503 CONFIGURATION_ERROR when DEEPGRAM_API_KEY is missing", async () => {
    delete process.env.DEEPGRAM_API_KEY;

    const { POST } = await import("@/app/api/transcription/route");
    const response = await POST(
      buildFormDataRequest({
        attemptId: ATTEMPT_ID,
        audio: new File(["audio"], "clip.wav", { type: "audio/wav" }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error.code).toBe(ERROR_CODES.CONFIGURATION_ERROR);
    expect(body.error.message).not.toContain("dg-secret-key");
  });
});

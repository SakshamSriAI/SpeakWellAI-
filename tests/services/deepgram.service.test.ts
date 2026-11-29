import { DeepgramError, DeepgramTimeoutError } from "@deepgram/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createDeepgramStreamingToken,
  resolveDeepgramLanguageConfig,
  transcribeAudioWithDeepgram,
} from "@/lib/services/deepgram.service";
import { ERROR_CODES } from "@/lib/utils/errors";
import { MAX_AUDIO_UPLOAD_BYTES } from "@/lib/validations/transcription";

describe("Deepgram speech-to-text service", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      DEEPGRAM_API_KEY: "dg-test-secret-key",
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it("maps SpeakWellAI language modes to supported Deepgram Nova-3 parameters", () => {
    expect(resolveDeepgramLanguageConfig("en-IN")).toEqual({
      model: "nova-3",
      language: "en-IN",
    });
    expect(resolveDeepgramLanguageConfig("hi-IN")).toEqual({
      model: "nova-3",
      language: "hi",
    });
    expect(resolveDeepgramLanguageConfig("hinglish")).toEqual({
      model: "nova-3",
      language: "multi",
      language_hint: ["en", "hi"],
    });
    expect(() => resolveDeepgramLanguageConfig("fr-FR" as never)).toThrowError(
      expect.objectContaining({ code: ERROR_CODES.VALIDATION_ERROR }),
    );
  });

  it("normalizes a successful Deepgram transcription with word timestamps and confidence", async () => {
    const transcribeFile = vi.fn().mockResolvedValue({
      metadata: { duration: 14.327 },
      results: {
        channels: [
          {
            detected_language: "en-IN",
            alternatives: [
              {
                transcript: "Hello, I built a college project using Next.js.",
                confidence: 0.94,
                words: [
                  { word: "hello", start: 0.1, end: 0.4, confidence: 0.96 },
                  { word: "project", start: 1.2, end: 1.7, confidence: 0.92 },
                ],
              },
            ],
          },
        ],
      },
    });

    const result = await transcribeAudioWithDeepgram(
      {
        audioBuffer: Buffer.from("webm-audio-bytes"),
        mimeType: "audio/webm;codecs=opus",
        filename: "attempt.webm",
        languageMode: "en-IN",
      },
      { client: { listen: { v1: { media: { transcribeFile } } } } as never },
    );

    expect(transcribeFile).toHaveBeenCalledWith(
      expect.objectContaining({
        contentType: "audio/webm",
        filename: "attempt.webm",
      }),
      expect.objectContaining({
        model: "nova-3",
        language: "en-IN",
        punctuate: true,
        smart_format: true,
      }),
      expect.objectContaining({
        timeoutInSeconds: 30,
      }),
    );

    expect(result).toEqual({
      transcript: "Hello, I built a college project using Next.js.",
      requestedLanguageMode: "en-IN",
      detectedLanguage: "en-IN",
      durationSeconds: 14.33,
      confidence: 0.94,
      isEmptySpeech: false,
      isLowConfidence: false,
      words: [
        { word: "hello", start: 0.1, end: 0.4, confidence: 0.96 },
        { word: "project", start: 1.2, end: 1.7, confidence: 0.92 },
      ],
    });
  });

  it("handles empty speech, low confidence, and Hinglish without mislabeling as English", async () => {
    const transcribeFile = vi
      .fn()
      .mockResolvedValueOnce({
        metadata: { duration: 3.5 },
        results: {
          channels: [
            {
              alternatives: [{ transcript: "   ", confidence: 0 }],
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        metadata: { duration: 8.2 },
        results: {
          channels: [
            {
              alternatives: [
                {
                  transcript: "Mera project Next.js pe hai",
                  confidence: 0.41,
                  languages: ["hi"],
                },
              ],
            },
          ],
        },
      });

    const mockClient = { listen: { v1: { media: { transcribeFile } } } } as never;

    const emptyResult = await transcribeAudioWithDeepgram(
      {
        audioBuffer: Buffer.from("silence"),
        mimeType: "audio/wav",
        languageMode: "hinglish",
      },
      { client: mockClient },
    );

    expect(emptyResult.isEmptySpeech).toBe(true);
    expect(emptyResult.isLowConfidence).toBe(true);
    expect(emptyResult.detectedLanguage).toBeNull();

    const lowConfHinglish = await transcribeAudioWithDeepgram(
      {
        audioBuffer: Buffer.from("hinglish-audio"),
        mimeType: "audio/ogg;codecs=opus",
        languageMode: "hinglish",
      },
      { client: mockClient },
    );

    expect(lowConfHinglish.isEmptySpeech).toBe(false);
    expect(lowConfHinglish.isLowConfidence).toBe(true);
    expect(lowConfHinglish.detectedLanguage).toBe("hi");
  });

  it("rejects empty audio, oversized audio, unsupported MIME types, and >180s recordings", async () => {
    await expect(
      transcribeAudioWithDeepgram({
        audioBuffer: Buffer.alloc(0),
        mimeType: "audio/webm",
        languageMode: "en-IN",
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR });

    await expect(
      transcribeAudioWithDeepgram({
        audioBuffer: Buffer.alloc(MAX_AUDIO_UPLOAD_BYTES + 1),
        mimeType: "audio/webm",
        languageMode: "en-IN",
      }),
    ).rejects.toMatchObject({ statusCode: 413, code: ERROR_CODES.PAYLOAD_TOO_LARGE });

    await expect(
      transcribeAudioWithDeepgram({
        audioBuffer: Buffer.from("plain-text"),
        mimeType: "text/plain",
        languageMode: "en-IN",
      }),
    ).rejects.toMatchObject({ statusCode: 415, code: ERROR_CODES.UNSUPPORTED_MEDIA_TYPE });

    const transcribeFile = vi.fn().mockResolvedValue({
      metadata: { duration: 185 },
      results: { channels: [{ alternatives: [{ transcript: "too long", confidence: 0.9 }] }] },
    });

    await expect(
      transcribeAudioWithDeepgram(
        {
          audioBuffer: Buffer.from("long-audio"),
          mimeType: "audio/mp4",
          languageMode: "en-IN",
        },
        { client: { listen: { v1: { media: { transcribeFile } } } } as never },
      ),
    ).rejects.toMatchObject({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR });
  });

  it("maps Deepgram timeouts, invalid API keys, and provider outages safely", async () => {
    const timeoutClient = {
      listen: {
        v1: {
          media: {
            transcribeFile: vi.fn().mockRejectedValue(new DeepgramTimeoutError("Timed out")),
          },
        },
      },
    };
    await expect(
      transcribeAudioWithDeepgram(
        { audioBuffer: Buffer.from("a"), mimeType: "audio/wav", languageMode: "en-IN" },
        { client: timeoutClient as never },
      ),
    ).rejects.toMatchObject({ statusCode: 504, code: ERROR_CODES.TRANSCRIPTION_TIMEOUT });

    const invalidKeyClient = {
      listen: {
        v1: {
          media: {
            transcribeFile: vi.fn().mockRejectedValue(
              new DeepgramError({ message: "Invalid credentials", statusCode: 401 }),
            ),
          },
        },
      },
    };
    await expect(
      transcribeAudioWithDeepgram(
        { audioBuffer: Buffer.from("a"), mimeType: "audio/wav", languageMode: "en-IN" },
        { client: invalidKeyClient as never },
      ),
    ).rejects.toMatchObject({ statusCode: 503, code: ERROR_CODES.TRANSCRIPTION_UNAVAILABLE });

    const outageClient = {
      listen: {
        v1: {
          media: {
            transcribeFile: vi.fn().mockRejectedValue(
              new DeepgramError({ message: "Upstream 503", statusCode: 503 }),
            ),
          },
        },
      },
    };
    await expect(
      transcribeAudioWithDeepgram(
        { audioBuffer: Buffer.from("a"), mimeType: "audio/wav", languageMode: "en-IN" },
        { client: outageClient as never },
      ),
    ).rejects.toMatchObject({ statusCode: 503, code: ERROR_CODES.TRANSCRIPTION_UNAVAILABLE });
  });

  it("grants a short-lived streaming token with language config", async () => {
    const grant = vi.fn().mockResolvedValue({
      access_token: "dg-temp-jwt",
      expires_in: 30,
    });
    const mockAuthClient = { auth: { v1: { tokens: { grant } } } } as never;

    const tokenData = await createDeepgramStreamingToken(
      { languageMode: "hinglish" },
      { client: mockAuthClient, now: () => 1_700_000_000_000 },
    );

    expect(grant).toHaveBeenCalledWith(
      { ttl_seconds: 30 },
      { timeoutInSeconds: 10, maxRetries: 1 },
    );
    expect(tokenData).toEqual({
      accessToken: "dg-temp-jwt",
      expiresInSeconds: 30,
      expiresAt: new Date(1_700_000_030_000).toISOString(),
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
  });

  it("rejects empty streaming token responses with TRANSCRIPTION_UNAVAILABLE", async () => {
    const grant = vi.fn().mockResolvedValue({ access_token: "  ", expires_in: 30 });
    const mockAuthClient = { auth: { v1: { tokens: { grant } } } } as never;

    await expect(
      createDeepgramStreamingToken(
        { languageMode: "en-IN" },
        { client: mockAuthClient },
      ),
    ).rejects.toMatchObject({
      statusCode: 502,
      code: ERROR_CODES.TRANSCRIPTION_UNAVAILABLE,
    });
  });
});

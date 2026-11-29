import { describe, expect, it, vi } from "vitest";
import type { CoachingEvent } from "@/lib/services/contextual-coaching.service";
import type { LiveSpeakingMetricsSnapshot } from "@/lib/services/live-speaking-metrics.service";
import {
  areSuggestionsSemanticallyEquivalent,
  CoachingOrchestrator,
  computeTokenSimilarity,
  normalizeSemanticTokens,
  SemanticCoachingController,
} from "@/lib/services/semantic-coaching.service";
import type { SemanticCoachingPayload } from "@/types/api";

function makeMetrics(
  overrides: Partial<LiveSpeakingMetricsSnapshot> = {},
): LiveSpeakingMetricsSnapshot {
  return {
    wpm: 128,
    isWpmEstimate: false,
    pace: "Natural",
    fillerCount: 0,
    detectedFillers: [],
    longPauseCount: 0,
    shortPauseCount: 0,
    wordCount: 16,
    isFrozen: false,
    ...overrides,
  };
}

function makeSemanticSuggestion(
  overrides: Partial<SemanticCoachingPayload> = {},
): SemanticCoachingPayload {
  return {
    category: "examples",
    topicKey: "add-real-example",
    title: "Add a concrete example",
    message: "Share one specific project where you applied this skill.",
    reason:
      "You stated your strength clearly, but an example will make it memorable.",
    evidence: "You mentioned your strength in general terms.",
    priority: "medium",
    confidence: 0.8,
    ...overrides,
  };
}

function createFetchMock(
  payload: {
    shouldSuggest: boolean;
    suggestion: SemanticCoachingPayload | null;
    addressedPreviousTopicKeys?: string[];
  },
  ok = true,
) {
  return vi.fn(async () => ({
    ok,
    json: async () =>
      ok
        ? {
            success: true,
            data: {
              shouldSuggest: payload.shouldSuggest,
              suggestion: payload.suggestion,
              addressedPreviousTopicKeys:
                payload.addressedPreviousTopicKeys ?? [],
            },
          }
        : {
            success: false,
            error: { code: "UPSTREAM_ERROR", message: "failed" },
          },
  })) as unknown as typeof fetch;
}

describe("semantic-coaching.service", () => {
  it("computes semantic token similarity and detects equivalent suggestions", () => {
    const tokens = normalizeSemanticTokens(
      "Give a concrete real-world example from your recent internship",
    );
    expect(tokens).toContain("example");
    expect(tokens).toContain("internship");

    const sim = computeTokenSimilarity(
      "Add a concrete project example",
      "Share one concrete example from a project",
    );
    expect(sim).toBeGreaterThanOrEqual(0.5);

    expect(
      areSuggestionsSemanticallyEquivalent(
        {
          category: "examples",
          topicKey: "add-real-example",
          message: "Give one specific example from your recent work.",
        },
        {
          category: "examples",
          topicKey: "add-real-example",
          message: "Mention a concrete situation from your job.",
        },
      ),
    ).toBe(true);

    expect(
      areSuggestionsSemanticallyEquivalent(
        {
          category: "examples",
          topicKey: "add-real-example",
          message: "Give one specific example from your recent work.",
        },
        {
          category: "specificity",
          topicKey: "quantify-impact",
          message: "Add numbers or metrics showing how your change helped users.",
        },
      ),
    ).toBe(false);
  });

  it("respects warmup, minimum words, cooldown, and max request cap", async () => {
    const fetchMock = createFetchMock({
      shouldSuggest: true,
      suggestion: makeSemanticSuggestion(),
    });
    const onSuggestion = vi.fn();

    const controller = new SemanticCoachingController({
      fetchImpl: fetchMock,
      onSuggestion,
      config: {
        minElapsedSeconds: 5,
        minWordsInitial: 8,
        minNewWordsBetweenRequests: 8,
        minRequestCooldownMs: 12_000,
        maxRequestsPerSession: 2,
      },
    });

    // Too early (< 5s)
    await controller.ingestTranscript({
      fullTranscript:
        "I am a software engineer who loves building products for users.",
      elapsedSeconds: 3,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 11 }),
      nowMs: 3_000,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Too few words (< 8)
    await controller.ingestTranscript({
      fullTranscript: "I am a software engineer.",
      elapsedSeconds: 7,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 5 }),
      nowMs: 7_000,
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // Meets thresholds -> first request
    await controller.ingestTranscript({
      fullTranscript:
        "I am a software engineer and I enjoy building reliable web apps every day.",
      elapsedSeconds: 10,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 14 }),
      nowMs: 10_000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onSuggestion).toHaveBeenCalledTimes(1);

    // Within cooldown (< 12s later) -> blocked
    await controller.ingestTranscript({
      fullTranscript:
        "I am a software engineer and I enjoy building reliable web apps every day with React and TypeScript and Node.",
      elapsedSeconds: 15,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 22 }),
      nowMs: 15_000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // After cooldown & >= 8 new words -> second request
    await controller.ingestTranscript({
      fullTranscript:
        "I am a software engineer and I enjoy building reliable web apps every day with React and TypeScript and Node.js in production.",
      elapsedSeconds: 24,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 24 }),
      nowMs: 24_000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Max requests per session (2) reached -> blocked
    await controller.ingestTranscript({
      fullTranscript:
        "I am a software engineer and I enjoy building reliable web apps every day with React and TypeScript and Node.js in production and testing pipelines thoroughly.",
      elapsedSeconds: 40,
      questionText: "Tell me about yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 35 }),
      nowMs: 40_000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("prevents duplicate suggestions and tracks addressed tips", async () => {
    const duplicate = makeSemanticSuggestion();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            shouldSuggest: true,
            suggestion: duplicate,
            addressedPreviousTopicKeys: [],
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            shouldSuggest: true,
            suggestion: duplicate,
            addressedPreviousTopicKeys: ["add-real-example"],
          },
        }),
      }) as unknown as typeof fetch;

    const onSuggestion = vi.fn();
    const controller = new SemanticCoachingController({
      fetchImpl: fetchMock,
      onSuggestion,
      config: {
        minElapsedSeconds: 5,
        minWordsInitial: 8,
        minNewWordsBetweenRequests: 8,
        minRequestCooldownMs: 10_000,
      },
    });

    await controller.ingestTranscript({
      fullTranscript:
        "I lead frontend engineering teams and focus on maintainable architecture.",
      elapsedSeconds: 8,
      questionText: "Describe your leadership style.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 10 }),
      nowMs: 8_000,
    });
    expect(onSuggestion).toHaveBeenCalledTimes(1);

    // Second call returns duplicate suggestion -> must be suppressed, and addressed key updated
    await controller.ingestTranscript({
      fullTranscript:
        "I lead frontend engineering teams and focus on maintainable architecture. For example last quarter I mentored three engineers.",
      elapsedSeconds: 20,
      questionText: "Describe your leadership style.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 19 }),
      nowMs: 20_000,
    });
    expect(onSuggestion).toHaveBeenCalledTimes(1);
    const history = controller.getHistory();
    expect(history[0]?.status).toBe("addressed");
  });

  it("cancels and ignores stale in-flight responses after reset or freeze", async () => {
    let resolveFetch!: (value: unknown) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    ) as unknown as typeof fetch;

    const onSuggestion = vi.fn();
    const controller = new SemanticCoachingController({
      fetchImpl: fetchMock,
      onSuggestion,
    });

    const pending = controller.ingestTranscript({
      fullTranscript:
        "I worked on migrating our payment service to a faster queue system.",
      elapsedSeconds: 8,
      questionText: "Tell me about a technical challenge.",
      categoryId: "technical-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 12 }),
      nowMs: 8_000,
    });

    // User discards or stops recording before fetch resolves
    controller.reset();

    resolveFetch({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          shouldSuggest: true,
          suggestion: makeSemanticSuggestion(),
          addressedPreviousTopicKeys: [],
        },
      }),
    });

    await pending;
    expect(onSuggestion).not.toHaveBeenCalled();
  });

  it("orchestrates delivery and content hints with swap cooldown and single active hint", () => {
    const orchestrator = new CoachingOrchestrator(8_000);

    const deliveryEvent: CoachingEvent = {
      id: "fast-1",
      category: "speaking_pace",
      title: "DELIVERY TIP",
      message: "You're speaking fast — slow down slightly.",
      supportingExplanation: "178 WPM",
      tone: "supportive",
      timestampMs: 10_000,
      triggerReason: "pace:Fast",
    };

    const hint1 = orchestrator.acceptDeliveryEvent(deliveryEvent, 10_000);
    expect(hint1?.source).toBe("delivery");
    expect(hint1?.badgeLabel).toBe("DELIVERY TIP");

    // Semantic suggestion within 8s swap cooldown should not immediately overwrite delivery hint
    const semanticSuggestion = {
      ...makeSemanticSuggestion(),
      id: "sem-1",
      status: "active" as const,
      timestampMs: 12_000,
      wordCountAtIssue: 20,
    };
    const hint2 = orchestrator.acceptSemanticSuggestion(
      semanticSuggestion,
      12_000,
    );
    expect(hint2?.id).toBe("fast-1");

    // After swap cooldown (>= 8s), semantic suggestion becomes active
    const hint3 = orchestrator.acceptSemanticSuggestion(
      semanticSuggestion,
      19_000,
    );
    expect(hint3?.source).toBe("content");
    expect(hint3?.badgeLabel).toBe("CONTENT TIP");
    expect(hint3?.reason).toBe(semanticSuggestion.reason);

    // Positive delivery reinforcement can still appear smoothly
    const positiveEvent: CoachingEvent = {
      id: "pos-1",
      category: "positive_reinforcement",
      title: "GOOD FLOW",
      message: "Steady pace and clear delivery.",
      tone: "positive",
      timestampMs: 21_000,
      triggerReason: "positive_flow",
    };
    const hint4 = orchestrator.acceptDeliveryEvent(positiveEvent, 21_000);
    expect(hint4?.badgeLabel).toBe("GOOD FLOW");
  });

  it("handles rephrased duplicate edge cases without blocking distinct issues in the same category", () => {
    // Rephrased across synonyms & underscore/hyphen topicKey formatting -> equivalent
    expect(
      areSuggestionsSemanticallyEquivalent(
        {
          category: "examples",
          topicKey: "add_example",
          message: "Share a real story from work.",
        },
        {
          category: "examples",
          topicKey: "add-real-example",
          message: "Mention one concrete situation from your internship.",
        },
      ),
    ).toBe(true);

    // Same category ('specificity') with genuinely different issues -> NOT blocked
    expect(
      areSuggestionsSemanticallyEquivalent(
        {
          category: "specificity",
          topicKey: "quantify-impact",
          message: "Add numbers showing how much latency improved.",
        },
        {
          category: "specificity",
          topicKey: "explain-root-cause",
          message: "Clarify why the database connection pool exhausted.",
        },
      ),
    ).toBe(false);
  });

  it("ignores stale responses arriving during json parsing after freeze or new recording start", async () => {
    let resolveJson!: (value: unknown) => void;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          new Promise((resolve) => {
            resolveJson = resolve;
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            shouldSuggest: true,
            suggestion: makeSemanticSuggestion({
              topicKey: "new-session-tip",
              title: "New session tip",
              message: "Add one measurable outcome from your latest project.",
            }),
            addressedPreviousTopicKeys: [],
          },
        }),
      }) as unknown as typeof fetch;

    const onSuggestion = vi.fn();
    const controller = new SemanticCoachingController({
      fetchImpl: fetchMock,
      onSuggestion,
    });

    const oldPending = controller.ingestTranscript({
      fullTranscript:
        "I worked on migrating our payment service to a faster queue system.",
      elapsedSeconds: 8,
      questionText: "Tell me about a technical challenge.",
      categoryId: "technical-interview",
      difficulty: null,
      languageMode: "en-IN",
      metrics: makeMetrics({ wordCount: 12 }),
      nowMs: 8_000,
    });

    // Wait a microtask so fetch resolves and enters response.json()
    await Promise.resolve();

    // User discards and starts a new recording while old response.json() is still pending
    controller.reset();
    const newPending = controller.ingestTranscript({
      fullTranscript:
        "Mera naam Aarav hai aur main abhi final year engineering student hoon.",
      elapsedSeconds: 9,
      questionText: "Introduce yourself.",
      categoryId: "hr-interview",
      difficulty: null,
      languageMode: "hinglish",
      metrics: makeMetrics({ wordCount: 12 }),
      nowMs: 12_000,
    });

    // Resolve old json AFTER reset + new recording started
    resolveJson({
      success: true,
      data: {
        shouldSuggest: true,
        suggestion: makeSemanticSuggestion({
          topicKey: "stale-tip",
          title: "Stale tip",
          message: "Stale suggestion from previous recording.",
        }),
        addressedPreviousTopicKeys: [],
      },
    });

    await Promise.all([oldPending, newPending]);

    expect(onSuggestion).toHaveBeenCalledTimes(1);
    expect(onSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ topicKey: "new-session-tip" }),
    );
  });

  it("supports conservative local addressed detection and bounded transcript context for Hindi/Hinglish", async () => {
    const fetchMock = createFetchMock({
      shouldSuggest: true,
      suggestion: makeSemanticSuggestion(),
    });
    const controller = new SemanticCoachingController({
      fetchImpl: fetchMock,
      config: {
        minElapsedSeconds: 5,
        minWordsInitial: 8,
        minNewWordsBetweenRequests: 8,
        minRequestCooldownMs: 5_000,
        maxRecentTranscriptChars: 80,
        maxEarlierSummaryChars: 50,
      },
    });

    await controller.ingestTranscript({
      fullTranscript:
        "Main team lead hoon aur mujhe backend systems design karna pasand hai.",
      elapsedSeconds: 8,
      questionText: "Tell me about your strengths.",
      categoryId: "workplace-communication",
      difficulty: null,
      languageMode: "hi-IN",
      metrics: makeMetrics({ wordCount: 12 }),
      nowMs: 8_000,
    });

    // User adds >= 8 words containing "for example" -> local addressed detection marks active tip addressed
    await controller.ingestTranscript({
      fullTranscript:
        "Main team lead hoon aur mujhe backend systems design karna pasand hai, for example last month I redesigned our caching layer for faster checkout.",
      elapsedSeconds: 16,
      questionText: "Tell me about your strengths.",
      categoryId: "workplace-communication",
      difficulty: null,
      languageMode: "hi-IN",
      metrics: makeMetrics({ wordCount: 24 }),
      nowMs: 16_000,
    });

    const history = controller.getHistory();
    expect(history[0]?.status).toBe("addressed");

    const secondCallBody = JSON.parse(
      ((fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[1]?.[1]
        ?.body as string) ?? "{}",
    );
    expect(secondCallBody.languageMode).toBe("hi-IN");
    expect(secondCallBody.recentTranscript.length).toBeLessThanOrEqual(80);
    expect(secondCallBody.earlierContextSummary).toBeTruthy();
  });
});

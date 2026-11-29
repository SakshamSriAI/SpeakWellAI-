import { describe, expect, it } from "vitest";
import { ContextualCoachingEngine } from "@/lib/services/contextual-coaching.service";
import {
  LiveSpeakingMetricsTracker,
  type LiveSpeakingMetricsSnapshot,
} from "@/lib/services/live-speaking-metrics.service";

function makeSnapshot(
  overrides: Partial<LiveSpeakingMetricsSnapshot> = {},
): LiveSpeakingMetricsSnapshot {
  return {
    wpm: 130,
    isWpmEstimate: false,
    pace: "Natural",
    fillerCount: 0,
    detectedFillers: [],
    longPauseCount: 0,
    shortPauseCount: 0,
    wordCount: 15,
    isFrozen: false,
    ...overrides,
  };
}

describe("contextual-coaching.service", () => {
  it("stays silent during initial warmup and when metrics are missing or unreliable", () => {
    const engine = new ContextualCoachingEngine();

    // Too early (< 6s) even with fast pace
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ pace: "Fast", wpm: 185, wordCount: 12 }),
        elapsedSeconds: 3,
        nowMs: 3_000,
      }),
    ).toBeNull();

    // Too few words (< 8)
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ pace: "Fast", wpm: 185, wordCount: 4 }),
        elapsedSeconds: 8,
        nowMs: 8_000,
      }),
    ).toBeNull();

    // Null WPM with no fillers/pauses
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ pace: null, wpm: null, wordCount: 10 }),
        elapsedSeconds: 10,
        nowMs: 10_000,
      }),
    ).toBeNull();
  });

  it("triggers speaking_pace hint only after sustained fast speaking", () => {
    const engine = new ContextualCoachingEngine();

    // First fast update: no hint yet
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ pace: "Fast", wpm: 175, wordCount: 12 }),
        elapsedSeconds: 8,
        nowMs: 8_000,
      }),
    ).toBeNull();

    // Second consecutive fast update: triggers supportive hint
    const hint = engine.evaluate({
      metrics: makeSnapshot({ pace: "Fast", wpm: 178, wordCount: 20 }),
      elapsedSeconds: 11,
      nowMs: 11_000,
    });
    expect(hint?.category).toBe("speaking_pace");
    expect(hint?.tone).toBe("supportive");
    expect(hint?.message).toContain("Slow down a little");
  });

  it("triggers filler_words hint on repeated fillers but not on a single filler", () => {
    const engine = new ContextualCoachingEngine();

    // Single filler -> silent
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ fillerCount: 1, wordCount: 12 }),
        elapsedSeconds: 8,
        nowMs: 8_000,
      }),
    ).toBeNull();

    // Second filler within window -> triggers hint
    const hint = engine.evaluate({
      metrics: makeSnapshot({ fillerCount: 2, wordCount: 16 }),
      elapsedSeconds: 12,
      nowMs: 12_000,
    });
    expect(hint?.category).toBe("filler_words");
    expect(hint?.message).toContain("short pause");
  });

  it("detects repeated long pauses while ignoring normal short pauses and single pauses", () => {
    const engine = new ContextualCoachingEngine();

    // Short pauses and 1 long pause -> silent
    expect(
      engine.evaluate({
        metrics: makeSnapshot({ shortPauseCount: 4, longPauseCount: 1 }),
        elapsedSeconds: 10,
        nowMs: 10_000,
      }),
    ).toBeNull();

    // Second long pause -> triggers supportive hint
    const hint = engine.evaluate({
      metrics: makeSnapshot({ shortPauseCount: 4, longPauseCount: 2 }),
      elapsedSeconds: 14,
      nowMs: 14_000,
    });
    expect(hint?.category).toBe("long_pauses");
    expect(hint?.message).toContain("thoughtful pause is completely fine");
  });

  it("enforces global and category cooldowns, prevents duplicate hints, and emits only one hint at a time", () => {
    const engine = new ContextualCoachingEngine();

    // Trigger filler_words at t=10s
    const first = engine.evaluate({
      metrics: makeSnapshot({ fillerCount: 2, pace: "Fast", wpm: 180 }),
      elapsedSeconds: 10,
      nowMs: 10_000,
    });
    expect(first?.category).toBe("filler_words");

    // Multiple signals arrive at t=14s (within 10s global cooldown) -> active hint stays unchanged
    const duringCooldown = engine.evaluate({
      metrics: makeSnapshot({
        fillerCount: 4,
        pace: "Fast",
        wpm: 185,
        longPauseCount: 3,
      }),
      elapsedSeconds: 14,
      nowMs: 14_000,
    });
    expect(duringCooldown?.id).toBe(first?.id);

    // After global cooldown (t=21s), filler_words is still on 25s category cooldown,
    // so next highest-priority signal (speaking_pace) can replace it as the single active hint.
    const next = engine.evaluate({
      metrics: makeSnapshot({
        fillerCount: 5,
        pace: "Fast",
        wpm: 185,
        longPauseCount: 3,
      }),
      elapsedSeconds: 21,
      nowMs: 21_000,
    });
    expect(next?.category).toBe("speaking_pace");
    expect(next?.id).not.toBe(first?.id);
  });

  it("provides positive reinforcement only when real metric improvement occurs", () => {
    const engine = new ContextualCoachingEngine();

    // Establish fast pace
    engine.evaluate({
      metrics: makeSnapshot({ pace: "Fast", wpm: 175 }),
      elapsedSeconds: 8,
      nowMs: 8_000,
    });
    const fastHint = engine.evaluate({
      metrics: makeSnapshot({ pace: "Fast", wpm: 178 }),
      elapsedSeconds: 10,
      nowMs: 10_000,
    });
    expect(fastHint?.category).toBe("speaking_pace");

    // Stabilize to Natural across 2 updates after global cooldown
    engine.evaluate({
      metrics: makeSnapshot({ pace: "Natural", wpm: 132 }),
      elapsedSeconds: 18,
      nowMs: 18_000,
    });
    const praise = engine.evaluate({
      metrics: makeSnapshot({ pace: "Natural", wpm: 130 }),
      elapsedSeconds: 22,
      nowMs: 22_000,
    });
    expect(praise?.category).toBe("positive_reinforcement");
    expect(praise?.tone).toBe("positive");
    expect(praise?.message).toContain("consistent");
  });

  it("freezes on stop and resets cleanly for new recordings", () => {
    const engine = new ContextualCoachingEngine();

    engine.evaluate({
      metrics: makeSnapshot({ fillerCount: 2 }),
      elapsedSeconds: 10,
      nowMs: 10_000,
    });
    expect(engine.getActiveHint()?.category).toBe("filler_words");

    engine.freeze();
    const afterFreeze = engine.evaluate({
      metrics: makeSnapshot({ longPauseCount: 4 }),
      elapsedSeconds: 25,
      nowMs: 25_000,
    });
    expect(afterFreeze?.category).toBe("filler_words");

    engine.reset();
    expect(engine.getActiveHint()).toBeNull();
  });

  it("does not trigger filler coaching for Hinglish conversational words", () => {
    const tracker = new LiveSpeakingMetricsTracker();
    const engine = new ContextualCoachingEngine();

    const snap = tracker.ingestFinalSegment({
      segment: "Achha matlab toh main apna project explain karta hoon",
      words: [
        { word: "Achha", start: 1.0, end: 1.3, confidence: 0.95 },
        { word: "matlab", start: 1.4, end: 1.7, confidence: 0.95 },
        { word: "toh", start: 1.8, end: 2.0, confidence: 0.95 },
        { word: "main", start: 2.1, end: 2.3, confidence: 0.95 },
        { word: "apna", start: 2.4, end: 2.6, confidence: 0.95 },
        { word: "project", start: 2.7, end: 3.1, confidence: 0.95 },
        { word: "explain", start: 3.2, end: 3.6, confidence: 0.95 },
        { word: "karta", start: 3.7, end: 4.0, confidence: 0.95 },
        { word: "hoon", start: 4.1, end: 4.4, confidence: 0.95 },
      ],
      elapsedSeconds: 8,
      languageMode: "hinglish",
    });

    expect(snap.fillerCount).toBe(0);
    expect(
      engine.evaluate({ metrics: snap, elapsedSeconds: 8, nowMs: 8_000 }),
    ).toBeNull();
  });
});

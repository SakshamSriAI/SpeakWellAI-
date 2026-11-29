import { describe, expect, it } from "vitest";
import {
  classifySpeakingPace,
  detectFillersInWords,
  LiveSpeakingMetricsTracker,
} from "@/lib/services/live-speaking-metrics.service";
import type { DeepgramStreamingWord } from "@/lib/services/deepgram-streaming.service";

function makeWords(
  tokens: Array<{ word: string; start: number; end: number }>,
): DeepgramStreamingWord[] {
  return tokens.map((t) => ({ ...t, confidence: 0.95 }));
}

describe("live-speaking-metrics.service", () => {
  it("calculates WPM accurately from Deepgram word timestamps and labels short recordings as estimates", () => {
    const tracker = new LiveSpeakingMetricsTracker();

    // Very short (< 3 words) -> null WPM
    const early = tracker.ingestFinalSegment({
      segment: "Hello there",
      words: makeWords([
        { word: "Hello", start: 0.5, end: 0.8 },
        { word: "there", start: 0.9, end: 1.2 },
      ]),
      elapsedSeconds: 1,
    });
    expect(early.wpm).toBeNull();
    expect(early.pace).toBeNull();

    // 4 words over 2.5s -> WPM calculated and marked as estimate (< 10 words / < 8s)
    const shortEst = tracker.ingestFinalSegment({
      segment: "I am ready",
      words: makeWords([
        { word: "I", start: 1.3, end: 1.5 },
        { word: "am", start: 1.6, end: 1.8 },
        { word: "ready", start: 2.5, end: 3.0 },
      ]),
      elapsedSeconds: 3,
    });
    // 5 words / (3.0 - 0.5 = 2.5s) * 60 = 120 WPM
    expect(shortEst.wordCount).toBe(5);
    expect(shortEst.wpm).toBe(120);
    expect(shortEst.isWpmEstimate).toBe(true);
    expect(shortEst.pace).toBe("Natural");

    // Add 6 more words up to 9.5s -> >= 10 words and >= 8s => no longer estimate
    const steady = tracker.ingestFinalSegment({
      segment: "to talk about my recent project",
      words: makeWords([
        { word: "to", start: 3.5, end: 3.7 },
        { word: "talk", start: 4.0, end: 4.4 },
        { word: "about", start: 5.0, end: 5.4 },
        { word: "my", start: 6.0, end: 6.3 },
        { word: "recent", start: 7.2, end: 7.8 },
        { word: "project", start: 8.8, end: 9.5 },
      ]),
      elapsedSeconds: 10,
    });
    // 11 words / (9.5 - 0.5 = 9.0s) * 60 = 73 WPM
    expect(steady.wordCount).toBe(11);
    expect(steady.wpm).toBe(73);
    expect(steady.isWpmEstimate).toBe(false);
    expect(steady.pace).toBe("Slow");
  });

  it("handles missing or invalid timestamps safely via elapsedSeconds fallback", () => {
    const tracker = new LiveSpeakingMetricsTracker();

    const snap = tracker.ingestFinalSegment({
      segment: "Hello everyone my name is Aarav",
      words: [
        { word: "Hello", start: -1, end: 0.5, confidence: 0.9 },
        { word: "everyone", start: Number.NaN, end: 1.0, confidence: 0.9 },
        { word: "my", start: 2.0, end: 1.5, confidence: 0.9 }, // end < start
      ],
      elapsedSeconds: 4,
    });

    expect(snap.wordCount).toBe(6);
    expect(snap.wpm).toBe(90); // 6 / 4 * 60
    expect(snap.isWpmEstimate).toBe(true);
    expect(snap.longPauseCount).toBe(0);
  });

  it("prevents duplicate word and pause counting when overlapping final segments arrive", () => {
    const tracker = new LiveSpeakingMetricsTracker();

    tracker.ingestFinalSegment({
      segment: "Um hello world",
      words: makeWords([
        { word: "Um", start: 1.0, end: 1.3 },
        { word: "hello", start: 2.5, end: 2.9 }, // 1.2s pause
        { word: "world", start: 3.0, end: 3.4 },
      ]),
      elapsedSeconds: 4,
    });

    // Overlapping replay of the same words
    const afterReplay = tracker.ingestFinalSegment({
      segment: "Um hello world",
      words: makeWords([
        { word: "Um", start: 1.0, end: 1.3 },
        { word: "hello", start: 2.5, end: 2.9 },
        { word: "world", start: 3.0, end: 3.4 },
      ]),
      elapsedSeconds: 4,
    });

    expect(afterReplay.wordCount).toBe(3);
    expect(afterReplay.fillerCount).toBe(1);
    expect(afterReplay.longPauseCount).toBe(1);
  });

  it("detects English fillers accurately while avoiding Hinglish and conversational false positives", () => {
    const english = detectFillersInWords(
      ["Um,", "I", "uh", "was", "erm", "you", "know", "thinking", "er..."],
      "en-IN",
    );
    expect(english.count).toBe(5);
    expect(english.fillers).toEqual([
      { word: "um", count: 1 },
      { word: "uh", count: 1 },
      { word: "erm", count: 1 },
      { word: "you know", count: 1 },
      { word: "er", count: 1 },
    ]);

    // Conversational "Do you know" / "If you know" must NOT be flagged
    const conversational = detectFillersInWords(
      ["Do", "you", "know", "if", "you", "know", "this", "answer"],
      "en-IN",
    );
    expect(conversational.count).toBe(0);

    // Hinglish ordinary words like matlab / achha / toh must NOT be flagged
    const hinglish = detectFillersInWords(
      ["Achha", "matlab", "toh", "main", "project", "explain", "karta", "hoon", "um"],
      "hinglish",
    );
    expect(hinglish.count).toBe(1);
    expect(hinglish.fillers).toEqual([{ word: "um", count: 1 }]);
  });

  it("detects pauses at the exact 1.0s threshold across segment boundaries and ignores leading/trailing silence", () => {
    const tracker = new LiveSpeakingMetricsTracker();

    // First word starts at 4.0s — leading silence must NOT count as an internal pause
    const seg1 = tracker.ingestFinalSegment({
      segment: "First part",
      words: makeWords([
        { word: "First", start: 4.0, end: 4.4 },
        { word: "part", start: 5.39, end: 5.7 }, // gap = 0.99s (< 1.0s -> short pause)
      ]),
      elapsedSeconds: 6,
    });
    expect(seg1.longPauseCount).toBe(0);
    expect(seg1.shortPauseCount).toBe(1);

    // Next segment starts at 6.70s (gap = 6.70 - 5.70 = 1.00s -> long pause!)
    // Followed by 1.5s gap inside segment
    const seg2 = tracker.ingestFinalSegment({
      segment: "second part here",
      words: makeWords([
        { word: "second", start: 6.7, end: 7.0 },
        { word: "part", start: 8.5, end: 8.9 }, // gap = 1.5s
      ]),
      elapsedSeconds: 9,
    });
    expect(seg2.longPauseCount).toBe(2);
  });

  it("freezes on stop and resets cleanly for retries", () => {
    const tracker = new LiveSpeakingMetricsTracker();

    tracker.ingestFinalSegment({
      segment: "Um testing one two three",
      words: makeWords([
        { word: "Um", start: 0.5, end: 0.8 },
        { word: "testing", start: 1.0, end: 1.4 },
        { word: "one", start: 1.5, end: 1.8 },
        { word: "two", start: 1.9, end: 2.2 },
        { word: "three", start: 2.3, end: 2.7 },
      ]),
      elapsedSeconds: 3,
    });

    const frozen = tracker.freeze();
    expect(frozen.isFrozen).toBe(true);
    expect(frozen.wordCount).toBe(5);

    // Late segment after stop must be ignored
    const afterFreeze = tracker.ingestFinalSegment({
      segment: "late words uh",
      words: makeWords([
        { word: "late", start: 4.0, end: 4.3 },
        { word: "uh", start: 4.4, end: 4.7 },
      ]),
      elapsedSeconds: 5,
    });
    expect(afterFreeze.wordCount).toBe(5);
    expect(afterFreeze.fillerCount).toBe(1);

    // Reset clears everything for retry
    const resetSnap = tracker.reset();
    expect(resetSnap).toEqual({
      wpm: null,
      isWpmEstimate: false,
      pace: null,
      fillerCount: 0,
      detectedFillers: [],
      longPauseCount: 0,
      shortPauseCount: 0,
      wordCount: 0,
      isFrozen: false,
    });
  });

  it("supports configurable pace thresholds", () => {
    expect(classifySpeakingPace(95)).toBe("Slow");
    expect(classifySpeakingPace(130)).toBe("Natural");
    expect(classifySpeakingPace(175)).toBe("Fast");
    expect(classifySpeakingPace(150, { slowMaxWpm: 110, fastMinWpm: 145 })).toBe(
      "Fast",
    );
  });
});

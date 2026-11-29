import { describe, expect, it } from "vitest";
import {
  buildLiveInsightsSummary,
  sanitizeLiveInsightsSummary,
} from "@/lib/services/live-insights.service";

describe("live-insights.service", () => {
  it("builds a complete LiveInsightsSummary from measured metrics and coaching events", () => {
    const summary = buildLiveInsightsSummary({
      metrics: {
        wpm: 168,
        isWpmEstimate: false,
        pace: "Fast",
        fillerCount: 3,
        detectedFillers: [
          { word: "um", count: 2 },
          { word: "uh", count: 1 },
        ],
        shortPauseCount: 2,
        longPauseCount: 1,
        wordCount: 42,
        isFrozen: true,
      },
      coachingEvents: [
        {
          id: "coach-1",
          category: "speaking_pace",
          title: "Speaking tip",
          message: "Take a breath. Slow down a little so your ideas can land.",
          tone: "supportive",
          timestampMs: 12000,
          triggerReason: "sustained_fast_pace",
        },
        {
          id: "coach-2",
          category: "positive_reinforcement",
          title: "Good flow",
          message: "Nice! Your pace is becoming more consistent.",
          tone: "positive",
          timestampMs: 24000,
          triggerReason: "pace_stabilized",
        },
      ],
      durationSeconds: 18,
      streamingAvailable: true,
    });

    expect(summary.schemaVersion).toBe(1);
    expect(summary.availability).toBe("full");
    expect(summary.estimatedWpm).toBe(168);
    expect(summary.pace).toBe("Fast");
    expect(summary.fillerCount).toBe(3);
    expect(summary.longPauseCount).toBe(1);
    expect(summary.coachingHintCount).toBe(2);
    expect(summary.coachingCategories).toEqual([
      "speaking_pace",
      "positive_reinforcement",
    ]);
  });

  it("preserves nulls and marks unavailable when streaming or metrics are missing", () => {
    const summary = buildLiveInsightsSummary({
      metrics: null,
      coachingEvents: [],
      durationSeconds: 20,
      streamingAvailable: false,
    });

    expect(summary.availability).toBe("unavailable");
    expect(summary.estimatedWpm).toBeNull();
    expect(summary.pace).toBeNull();
    expect(summary.fillerCount).toBeNull();
    expect(summary.longPauseCount).toBeNull();
    expect(summary.durationSeconds).toBe(20);
  });

  it("validates and re-derives server-trusted fields while rejecting malformed payloads", () => {
    expect(sanitizeLiveInsightsSummary("invalid")).toBeNull();
    expect(
      sanitizeLiveInsightsSummary({
        schemaVersion: 1,
        estimatedWpm: 9999,
      }),
    ).toBeNull();

    // Tampered pace ("Slow" for 175 WPM) and mismatched hint count are corrected server-side
    const sanitized = sanitizeLiveInsightsSummary({
      schemaVersion: 1,
      estimatedWpm: 175,
      isWpmEstimate: false,
      pace: "Slow",
      fillerCount: 2,
      fillerBreakdown: [{ word: "um", count: 2 }],
      shortPauseCount: 1,
      longPauseCount: 0,
      wordCount: 30,
      durationSeconds: 12,
      coachingHintCount: 5,
      coachingCategories: ["long_pauses"],
      coachingEvents: [
        {
          category: "speaking_pace",
          title: "Speaking tip",
          message: "Slow down a little.",
          tone: "supportive",
          triggerReason: "sustained_fast_pace",
          timestampMs: 10000,
        },
      ],
      availability: "unavailable",
    });

    expect(sanitized).not.toBeNull();
    expect(sanitized?.pace).toBe("Fast");
    expect(sanitized?.coachingHintCount).toBe(1);
    expect(sanitized?.coachingCategories).toEqual(["speaking_pace"]);
    expect(sanitized?.availability).toBe("full");
  });
});

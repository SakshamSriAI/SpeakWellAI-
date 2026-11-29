import { z } from "zod";
import type { CoachingEvent } from "@/lib/services/contextual-coaching.service";
import {
  classifySpeakingPace,
  type LiveSpeakingMetricsSnapshot,
} from "@/lib/services/live-speaking-metrics.service";
import type {
  LiveInsightCoachingCategory,
  LiveInsightsCoachingEventItem,
  LiveInsightsSummary,
} from "@/types/api";

const COACHING_CATEGORY_VALUES = [
  "speaking_pace",
  "filler_words",
  "long_pauses",
  "sentence_flow",
  "positive_reinforcement",
] as const;

export const liveInsightsSummarySchema = z
  .object({
    schemaVersion: z.literal(1),
    estimatedWpm: z.number().int().min(10).max(400).nullable(),
    isWpmEstimate: z.boolean(),
    pace: z.enum(["Slow", "Natural", "Fast"]).nullable(),
    fillerCount: z.number().int().min(0).max(500).nullable(),
    fillerBreakdown: z
      .array(
        z.object({
          word: z.string().trim().min(1).max(32),
          count: z.number().int().min(1).max(500),
        }),
      )
      .max(20),
    shortPauseCount: z.number().int().min(0).max(500).nullable(),
    longPauseCount: z.number().int().min(0).max(500).nullable(),
    wordCount: z.number().int().min(0).max(5000),
    durationSeconds: z.number().int().min(0).max(3600).nullable(),
    coachingHintCount: z.number().int().min(0).max(50),
    coachingCategories: z.array(z.enum(COACHING_CATEGORY_VALUES)).max(10),
    coachingEvents: z
      .array(
        z.object({
          category: z.enum(COACHING_CATEGORY_VALUES),
          title: z.string().trim().min(1).max(60),
          message: z.string().trim().min(1).max(240),
          tone: z.enum(["supportive", "positive"]),
          triggerReason: z.string().trim().min(1).max(80),
          timestampMs: z.number().finite().nonnegative(),
        }),
      )
      .max(20),
    availability: z.enum(["full", "partial", "unavailable"]),
  })
  .strict();

/**
 * Builds a structured, non-fabricated LiveInsightsSummary from measured
 * live metrics and recorded coaching events.
 */
export function buildLiveInsightsSummary(input: {
  metrics: LiveSpeakingMetricsSnapshot | null;
  coachingEvents?: CoachingEvent[];
  durationSeconds?: number | null;
  streamingAvailable?: boolean;
}): LiveInsightsSummary {
  const events: LiveInsightsCoachingEventItem[] = (input.coachingEvents ?? [])
    .slice(0, 20)
    .map((evt) => ({
      category: evt.category,
      title: evt.title,
      message: evt.message,
      tone: evt.tone,
      triggerReason: evt.triggerReason,
      timestampMs: Math.max(0, Math.round(evt.timestampMs)),
    }));

  const categories = Array.from(
    new Set<LiveInsightCoachingCategory>(events.map((e) => e.category)),
  );

  const durationSeconds =
    typeof input.durationSeconds === "number" &&
    Number.isFinite(input.durationSeconds) &&
    input.durationSeconds >= 0
      ? Math.min(3600, Math.round(input.durationSeconds))
      : null;

  if (!input.metrics || input.streamingAvailable === false || input.metrics.wordCount === 0) {
    return {
      schemaVersion: 1,
      estimatedWpm: null,
      isWpmEstimate: false,
      pace: null,
      fillerCount: null,
      fillerBreakdown: [],
      shortPauseCount: null,
      longPauseCount: null,
      wordCount: input.metrics?.wordCount ?? 0,
      durationSeconds,
      coachingHintCount: events.length,
      coachingCategories: categories,
      coachingEvents: events,
      availability: "unavailable",
    };
  }

  const { metrics } = input;
  const estimatedWpm =
    metrics.wpm !== null && Number.isFinite(metrics.wpm) && metrics.wpm >= 10
      ? Math.min(400, Math.round(metrics.wpm))
      : null;

  const availability: LiveInsightsSummary["availability"] =
    estimatedWpm !== null ? "full" : "partial";

  return {
    schemaVersion: 1,
    estimatedWpm,
    isWpmEstimate: metrics.isWpmEstimate,
    pace: estimatedWpm !== null ? classifySpeakingPace(estimatedWpm) : null,
    fillerCount: Math.max(0, Math.round(metrics.fillerCount)),
    fillerBreakdown: metrics.detectedFillers.slice(0, 20).map((f) => ({
      word: f.word,
      count: f.count,
    })),
    shortPauseCount: Math.max(0, Math.round(metrics.shortPauseCount)),
    longPauseCount: Math.max(0, Math.round(metrics.longPauseCount)),
    wordCount: Math.max(0, Math.round(metrics.wordCount)),
    durationSeconds,
    coachingHintCount: events.length,
    coachingCategories: categories,
    coachingEvents: events,
    availability,
  };
}

/**
 * Validates and normalizes an untrusted client-supplied LiveInsightsSummary.
 * Re-derives `pace`, `coachingHintCount`, and `coachingCategories` on the server
 * so inconsistent or tampered client values are never trusted blindly.
 */
export function sanitizeLiveInsightsSummary(
  raw: unknown,
): LiveInsightsSummary | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  const parsed = liveInsightsSummarySchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }

  const data = parsed.data;
  const normalizedWpm =
    data.estimatedWpm !== null && data.wordCount > 0 ? data.estimatedWpm : null;
  const normalizedPace =
    normalizedWpm !== null ? classifySpeakingPace(normalizedWpm) : null;
  const categories = Array.from(
    new Set<LiveInsightCoachingCategory>(
      data.coachingEvents.map((e) => e.category),
    ),
  );

  return {
    ...data,
    estimatedWpm: normalizedWpm,
    pace: normalizedPace,
    coachingHintCount: data.coachingEvents.length,
    coachingCategories: categories,
    availability:
      data.wordCount === 0
        ? "unavailable"
        : normalizedWpm !== null
          ? "full"
          : "partial",
  };
}

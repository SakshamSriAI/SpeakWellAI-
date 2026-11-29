import { describe, expect, it } from "vitest";
import {
  computePracticeStreaks,
  computeProgressAnalytics,
  toLocalDateKey,
} from "@/lib/services/progress.service";

describe("progress.service", () => {
  it("returns clean empty state when user has no sessions", () => {
    const result = computeProgressAnalytics({
      sessions: [],
      attempts: [],
      evaluations: [],
      now: new Date("2026-11-29T10:00:00.000Z"),
    });

    expect(result.summary).toEqual({
      totalCompletedSessions: 0,
      totalPracticeSeconds: null,
      averageOverallScore: null,
      distinctPracticeDays: 0,
      currentStreakDays: 0,
      bestStreakDays: 0,
    });
    expect(result.scoreTrend).toEqual([]);
    expect(result.categoryBreakdown).toEqual([]);
    expect(result.difficultyBreakdown).toEqual([]);
    expect(result.topStrengths).toEqual([]);
    expect(result.topImprovementAreas).toEqual([]);
    expect(result.lowestSkill).toBeNull();
    expect(result.recentActivity).toEqual([]);
    expect(result.nextFocus).toHaveLength(1);
    expect(result.nextFocus[0]?.recommendedCategory).toBe("hr_interview");
  });

  it("handles a single completed session accurately", () => {
    const result = computeProgressAnalytics({
      sessions: [
        {
          id: "s1",
          category: "technical_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-29T08:00:00.000Z",
          completed_at: "2026-11-29T08:05:00.000Z",
        },
      ],
      attempts: [
        {
          id: "a1",
          session_id: "s1",
          attempt_number: 1,
          duration_seconds: 42,
          created_at: "2026-11-29T08:02:00.000Z",
        },
      ],
      evaluations: [
        {
          id: "e1",
          attempt_id: "a1",
          overall_score: 76,
          confidence_score: 80,
          clarity_score: 78,
          grammar_score: 74,
          fluency_score: 70,
          vocabulary_score: 78,
          strengths: ["Clear structure"],
          improvement_suggestions: ["Reduce filler words"],
          created_at: "2026-11-29T08:03:00.000Z",
        },
      ],
      now: new Date("2026-11-29T12:00:00.000Z"),
    });

    expect(result.summary).toEqual({
      totalCompletedSessions: 1,
      totalPracticeSeconds: 42,
      averageOverallScore: 76,
      distinctPracticeDays: 1,
      currentStreakDays: 1,
      bestStreakDays: 1,
    });
    expect(result.scoreTrend).toHaveLength(1);
    expect(result.scoreTrend[0]?.overallScore).toBe(76);
    expect(result.lowestSkill).toEqual({
      key: "fluency",
      label: "Fluency",
      averageScore: 70,
    });
  });

  it("excludes incomplete and abandoned sessions from completed totals and averages", () => {
    const result = computeProgressAnalytics({
      sessions: [
        {
          id: "s-completed",
          category: "hr_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-28T10:00:00.000Z",
          completed_at: "2026-11-28T10:05:00.000Z",
        },
        {
          id: "s-progress",
          category: "workplace_communication",
          difficulty: "intermediate",
          status: "in_progress",
          started_at: "2026-11-29T10:00:00.000Z",
          completed_at: null,
        },
        {
          id: "s-abandoned",
          category: "presentation",
          difficulty: "advanced",
          status: "abandoned",
          started_at: "2026-11-27T10:00:00.000Z",
          completed_at: null,
        },
      ],
      attempts: [
        {
          id: "a1",
          session_id: "s-completed",
          attempt_number: 1,
          duration_seconds: 30,
          created_at: "2026-11-28T10:02:00.000Z",
        },
        {
          id: "a2",
          session_id: "s-progress",
          attempt_number: 1,
          duration_seconds: 90,
          created_at: "2026-11-29T10:02:00.000Z",
        },
      ],
      evaluations: [
        {
          id: "e1",
          attempt_id: "a1",
          overall_score: 82,
          confidence_score: 82,
          clarity_score: 82,
          grammar_score: 82,
          fluency_score: 82,
          vocabulary_score: 82,
          strengths: ["Strong opening"],
          improvement_suggestions: ["Add one more example"],
          created_at: "2026-11-28T10:03:00.000Z",
        },
        {
          id: "e2",
          attempt_id: "a2",
          overall_score: 40,
          confidence_score: 40,
          clarity_score: 40,
          grammar_score: 40,
          fluency_score: 40,
          vocabulary_score: 40,
          strengths: [],
          improvement_suggestions: [],
          created_at: "2026-11-29T10:03:00.000Z",
        },
      ],
      now: new Date("2026-11-29T12:00:00.000Z"),
    });

    expect(result.summary.totalCompletedSessions).toBe(1);
    expect(result.summary.totalPracticeSeconds).toBe(30);
    expect(result.summary.averageOverallScore).toBe(82);
    expect(result.categoryBreakdown.map((c) => c.category)).toEqual([
      "hr_interview",
    ]);
    expect(result.recentActivity).toHaveLength(3);
  });

  it("deduplicates evaluations and handles null durations without fabricating", () => {
    const result = computeProgressAnalytics({
      sessions: [
        {
          id: "s1",
          category: "college_viva",
          difficulty: null,
          status: "completed",
          started_at: "2026-11-29T09:00:00.000Z",
          completed_at: "2026-11-29T09:06:00.000Z",
        },
      ],
      attempts: [
        {
          id: "a1",
          session_id: "s1",
          attempt_number: 1,
          duration_seconds: null,
          created_at: "2026-11-29T09:02:00.000Z",
        },
        {
          id: "a2",
          session_id: "s1",
          attempt_number: 2,
          duration_seconds: null,
          created_at: "2026-11-29T09:04:00.000Z",
        },
      ],
      evaluations: [
        {
          id: "e1",
          attempt_id: "a1",
          overall_score: 60,
          confidence_score: 60,
          clarity_score: 60,
          grammar_score: 60,
          fluency_score: 60,
          vocabulary_score: 60,
          strengths: ["Clear voice"],
          improvement_suggestions: ["Slow down slightly"],
          created_at: "2026-11-29T09:02:30.000Z",
        },
        {
          id: "e1-dup",
          attempt_id: "a1",
          overall_score: 64,
          confidence_score: 64,
          clarity_score: 64,
          grammar_score: 64,
          fluency_score: 64,
          vocabulary_score: 64,
          strengths: ["Clear voice"],
          improvement_suggestions: ["Slow down slightly"],
          created_at: "2026-11-29T09:02:45.000Z",
        },
        {
          id: "e2",
          attempt_id: "a2",
          overall_score: 80,
          confidence_score: 80,
          clarity_score: 80,
          grammar_score: 80,
          fluency_score: 80,
          vocabulary_score: 80,
          strengths: ["clear voice", "Better pacing"],
          improvement_suggestions: ["Keep concluding firmly"],
          created_at: "2026-11-29T09:04:30.000Z",
        },
      ],
      now: new Date("2026-11-29T12:00:00.000Z"),
    });

    expect(result.summary.totalPracticeSeconds).toBeNull();
    // Deduplicated: a1 -> 64, a2 -> 80 => avg 72
    expect(result.summary.averageOverallScore).toBe(72);
    // Trend uses latest attempt's score (80)
    expect(result.scoreTrend[0]?.overallScore).toBe(80);
    expect(result.difficultyBreakdown).toEqual([]);
    expect(result.untaggedDifficultySessionCount).toBe(1);
    expect(result.topStrengths[0]).toEqual({ text: "Clear voice", count: 2 });
  });

  it("computes local calendar dates and streaks accurately across timezone offsets", () => {
    // 2026-11-28T20:00:00Z is 2026-11-29 01:30 AM in IST (tzOffset = -330)
    expect(toLocalDateKey("2026-11-28T20:00:00.000Z", -330)).toBe(
      "2026-11-29",
    );

    expect(
      computePracticeStreaks(
        ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-28", "2026-11-29"],
        "2026-11-29",
      ),
    ).toEqual({
      currentStreakDays: 2,
      bestStreakDays: 3,
    });

    // Streak resets when last practice was 2 days ago
    expect(
      computePracticeStreaks(["2026-11-25", "2026-11-26", "2026-11-27"], "2026-11-29"),
    ).toEqual({
      currentStreakDays: 0,
      bestStreakDays: 3,
    });
  });
});

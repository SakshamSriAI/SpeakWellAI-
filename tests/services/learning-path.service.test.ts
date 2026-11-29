import { describe, expect, it } from "vitest";
import { computeLearningPath } from "@/lib/services/learning-path.service";
import type { PracticeQuestionItem } from "@/types/api";

const QUESTIONS: PracticeQuestionItem[] = [
  {
    id: "q1",
    category: "hr_interview",
    difficulty: "beginner",
    question_text: "Tell me about yourself.",
    language: "en-IN",
  },
  {
    id: "q2",
    category: "hr_interview",
    difficulty: "beginner",
    question_text: "What are your strengths?",
    language: "en-IN",
  },
  {
    id: "q3",
    category: "hr_interview",
    difficulty: "intermediate",
    question_text: "Describe a challenge you solved in a team.",
    language: "en-IN",
  },
  {
    id: "q4",
    category: "technical_interview",
    difficulty: "beginner",
    question_text: "Explain a recent project architecture.",
    language: "en-IN",
  },
];

describe("learning-path.service", () => {
  it("returns insufficient-data baseline respecting user preferences when history is empty", () => {
    const result = computeLearningPath({
      sessions: [],
      attempts: [],
      evaluations: [],
      preferences: {
        preferredLanguage: "hinglish",
        preferredDifficulty: "intermediate",
        preferredCategory: "workplace_communication",
      },
      questions: QUESTIONS,
    });

    expect(result.profile.confidenceLevel).toBe("insufficient");
    expect(result.profile.evidenceCount).toBe(0);
    expect(result.profile.strongestSkill).toBeNull();
    expect(result.profile.primaryFocusSkill).toBeNull();
    expect(result.recommendations).toHaveLength(1);
    expect(result.dailyPlan.recommendedCategory).toBe("workplace_communication");
    expect(result.dailyPlan.suggestedDifficulty).toBe("intermediate");
    expect(result.dailyPlan.preferredLanguage).toBe("hinglish");
  });

  it("handles historical attempts without live_insights and avoids declaring patterns from 1 attempt", () => {
    const result = computeLearningPath({
      sessions: [
        {
          id: "s1",
          category: "hr_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-28T10:00:00.000Z",
          completed_at: "2026-11-28T10:05:00.000Z",
        },
        {
          id: "s2",
          category: "technical_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-29T10:00:00.000Z",
          completed_at: "2026-11-29T10:05:00.000Z",
        },
      ],
      attempts: [
        {
          id: "a1",
          session_id: "s1",
          question_id: "q1",
          attempt_number: 1,
          duration_seconds: 40,
          live_insights: null,
          created_at: "2026-11-28T10:02:00.000Z",
        },
        {
          id: "a2",
          session_id: "s2",
          question_id: "q4",
          attempt_number: 1,
          duration_seconds: 45,
          live_insights: null,
          created_at: "2026-11-29T10:02:00.000Z",
        },
      ],
      evaluations: [
        {
          id: "e1",
          attempt_id: "a1",
          overall_score: 74,
          confidence_score: 82,
          clarity_score: 64,
          grammar_score: 78,
          fluency_score: 75,
          vocabulary_score: 76,
          strengths: ["Friendly tone"],
          improvement_suggestions: ["Lead with your main point"],
          created_at: "2026-11-28T10:03:00.000Z",
        },
        {
          id: "e2",
          attempt_id: "a2",
          overall_score: 78,
          confidence_score: 84,
          clarity_score: 66,
          grammar_score: 80,
          fluency_score: 78,
          vocabulary_score: 78,
          strengths: ["Friendly tone"],
          improvement_suggestions: ["Lead with your main point"],
          created_at: "2026-11-29T10:03:00.000Z",
        },
      ],
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: null,
      },
      questions: QUESTIONS,
    });

    expect(result.profile.confidenceLevel).toBe("emerging");
    expect(result.profile.liveInsightsAttemptCount).toBe(0);
    expect(result.profile.pacePattern.status).toBe("insufficient_data");
    expect(result.profile.fillerPattern.status).toBe("insufficient_data");
    expect(result.profile.strongestSkill?.key).toBe("confidence");
    expect(result.profile.primaryFocusSkill?.key).toBe("clarity");
    expect(result.recommendations[0]?.targetSkill).toBe("clarity");
  });

  it("detects recurring filler/pace patterns, avoids duplicate target skills, and skips recently asked questions", () => {
    const liveFastWithFillers = {
      schemaVersion: 1,
      estimatedWpm: 174,
      isWpmEstimate: false,
      pace: "Fast",
      fillerCount: 4,
      fillerBreakdown: [{ word: "um", count: 4 }],
      shortPauseCount: 1,
      longPauseCount: 0,
      wordCount: 40,
      durationSeconds: 14,
      coachingHintCount: 1,
      coachingCategories: ["speaking_pace"],
      coachingEvents: [],
      availability: "full",
    };

    const result = computeLearningPath({
      sessions: [
        {
          id: "s1",
          category: "hr_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-28T10:00:00.000Z",
          completed_at: "2026-11-28T10:05:00.000Z",
        },
        {
          id: "s2",
          category: "hr_interview",
          difficulty: "beginner",
          status: "completed",
          started_at: "2026-11-29T10:00:00.000Z",
          completed_at: "2026-11-29T10:05:00.000Z",
        },
      ],
      attempts: [
        {
          id: "a1",
          session_id: "s1",
          question_id: "q1",
          attempt_number: 1,
          duration_seconds: 20,
          live_insights: liveFastWithFillers,
          created_at: "2026-11-28T10:02:00.000Z",
        },
        {
          id: "a2",
          session_id: "s2",
          question_id: "q1",
          attempt_number: 1,
          duration_seconds: 20,
          live_insights: liveFastWithFillers,
          created_at: "2026-11-29T10:02:00.000Z",
        },
      ],
      evaluations: [
        {
          id: "e1",
          attempt_id: "a1",
          overall_score: 70,
          confidence_score: 75,
          clarity_score: 72,
          grammar_score: 74,
          fluency_score: 62,
          vocabulary_score: 74,
          strengths: ["Good examples"],
          improvement_suggestions: ["Slow down"],
          created_at: "2026-11-28T10:03:00.000Z",
        },
        {
          id: "e2",
          attempt_id: "a2",
          overall_score: 72,
          confidence_score: 76,
          clarity_score: 74,
          grammar_score: 76,
          fluency_score: 64,
          vocabulary_score: 76,
          strengths: ["Good examples"],
          improvement_suggestions: ["Slow down"],
          created_at: "2026-11-29T10:03:00.000Z",
        },
      ],
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: "hr_interview",
      },
      questions: QUESTIONS,
    });

    expect(result.profile.fillerPattern.status).toBe("elevated");
    expect(result.profile.pacePattern.status).toBe("often_fast");
    const targetSkills = result.recommendations.map((r) => r.targetSkill);
    expect(new Set(targetSkills).size).toBe(targetSkills.length);
    // q1 was already asked, so recommendedQuestion should pick unseen q2
    expect(result.dailyPlan.recommendedQuestion?.id).toBe("q2");
  });

  it("only steps up difficulty after >= 3 strong attempts at the current level and detects improvement", () => {
    const sessions = [1, 2, 3, 4].map((n) => ({
      id: `s${n}`,
      category: "hr_interview" as const,
      difficulty: "beginner" as const,
      status: "completed" as const,
      started_at: `2026-11-2${n}T10:00:00.000Z`,
      completed_at: `2026-11-2${n}T10:05:00.000Z`,
    }));
    const attempts = [1, 2, 3, 4].map((n) => ({
      id: `a${n}`,
      session_id: `s${n}`,
      question_id: "q1",
      attempt_number: 1,
      duration_seconds: 35,
      live_insights: null,
      created_at: `2026-11-2${n}T10:02:00.000Z`,
    }));
    const evaluations = [80, 82, 88, 90].map((score, idx) => ({
      id: `e${idx + 1}`,
      attempt_id: `a${idx + 1}`,
      overall_score: score,
      confidence_score: score,
      clarity_score: score,
      grammar_score: score,
      fluency_score: score,
      vocabulary_score: score,
      strengths: ["Clear structure"],
      improvement_suggestions: ["Keep practicing"],
      created_at: `2026-11-2${idx + 1}T10:03:00.000Z`,
    }));

    const result = computeLearningPath({
      sessions,
      attempts,
      evaluations,
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: "hr_interview",
      },
      questions: QUESTIONS,
    });

    expect(result.profile.confidenceLevel).toBe("established");
    expect(result.profile.recentImprovementSummary).toContain("8 points higher");
    expect(
      result.recommendations.some((r) => r.suggestedDifficulty === "intermediate"),
    ).toBe(true);
  });

  it("handles exhausted question pools, empty question lists, and never recommends unrelated categories", () => {
    const exhausted = computeLearningPath({
      sessions: [1, 2].map((n) => ({
        id: `s${n}`,
        category: "hr_interview" as const,
        difficulty: "beginner" as const,
        status: "completed" as const,
        started_at: `2026-11-2${n}T10:00:00.000Z`,
        completed_at: `2026-11-2${n}T10:05:00.000Z`,
      })),
      attempts: [
        {
          id: "a1",
          session_id: "s1",
          question_id: "q1",
          attempt_number: 1,
          duration_seconds: 30,
          live_insights: null,
          created_at: "2026-11-21T10:02:00.000Z",
        },
        {
          id: "a2",
          session_id: "s2",
          question_id: "q2",
          attempt_number: 1,
          duration_seconds: 30,
          live_insights: null,
          created_at: "2026-11-22T10:02:00.000Z",
        },
      ],
      evaluations: [1, 2].map((n) => ({
        id: `e${n}`,
        attempt_id: `a${n}`,
        overall_score: 70,
        confidence_score: 65,
        clarity_score: 75,
        grammar_score: 75,
        fluency_score: 75,
        vocabulary_score: 75,
        strengths: ["Clear"],
        improvement_suggestions: ["Keep going"],
        created_at: `2026-11-2${n}T10:03:00.000Z`,
      })),
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: "hr_interview",
      },
      questions: QUESTIONS,
    });

    // Both q1 and q2 were attempted, so it falls back to a valid hr_interview question
    expect(exhausted.dailyPlan.recommendedQuestion?.category).toBe("hr_interview");

    // When preferredCategory has 0 active questions, recommendedQuestion must be null (never unrelated category)
    const noMatchingQuestions = computeLearningPath({
      sessions: [],
      attempts: [],
      evaluations: [],
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: "workplace_communication",
      },
      questions: QUESTIONS,
    });
    expect(noMatchingQuestions.dailyPlan.recommendedQuestion).toBeNull();
  });

  it("reports declining scores honestly, mixes live_insights and null attempts, and blocks difficulty step-up on null-difficulty legacy sessions", () => {
    const result = computeLearningPath({
      sessions: [1, 2, 3, 4].map((n) => ({
        id: `s${n}`,
        category: "hr_interview" as const,
        difficulty: null, // Legacy sessions without difficulty
        status: "completed" as const,
        started_at: `2026-11-2${n}T10:00:00.000Z`,
        completed_at: `2026-11-2${n}T10:05:00.000Z`,
      })),
      attempts: [1, 2, 3, 4].map((n) => ({
        id: `a${n}`,
        session_id: `s${n}`,
        question_id: "q1",
        attempt_number: 1,
        duration_seconds: 35,
        live_insights:
          n === 4
            ? {
                schemaVersion: 1,
                estimatedWpm: 130,
                isWpmEstimate: false,
                pace: "Natural",
                fillerCount: 1,
                fillerBreakdown: [],
                shortPauseCount: 0,
                longPauseCount: 0,
                wordCount: 30,
                durationSeconds: 14,
                coachingHintCount: 0,
                coachingCategories: [],
                coachingEvents: [],
                availability: "full",
              }
            : null,
        created_at: `2026-11-2${n}T10:02:00.000Z`,
      })),
      evaluations: [90, 88, 76, 74].map((score, idx) => ({
        id: `e${idx + 1}`,
        attempt_id: `a${idx + 1}`,
        overall_score: score,
        confidence_score: score,
        clarity_score: score,
        grammar_score: score,
        fluency_score: score,
        vocabulary_score: score,
        strengths: ["Good pace"],
        improvement_suggestions: ["Add detail"],
        created_at: `2026-11-2${idx + 1}T10:03:00.000Z`,
      })),
      preferences: {
        preferredLanguage: "en-IN",
        preferredDifficulty: "intermediate",
        preferredCategory: "hr_interview",
      },
      questions: QUESTIONS,
    });

    expect(result.profile.liveInsightsAttemptCount).toBe(1);
    expect(result.profile.pacePattern.status).toBe("insufficient_data");
    expect(result.profile.recentImprovementSummary).toContain("dipped by 14 points");
    // Legacy null-difficulty sessions must NOT trigger step-up to advanced
    expect(
      result.recommendations.some((r) => r.suggestedDifficulty === "advanced"),
    ).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  attemptNumberSchema,
  createPracticeAttemptSchema,
  createPracticeSessionSchema,
  createSpeakingEvaluationSchema,
  durationSecondsSchema,
  practiceCategorySchema,
  practiceQuestionsQuerySchema,
  profileUpdateSchema,
  scoreSchema,
  updatePracticeSessionSchema,
} from "@/lib/validations/database";
import { PRACTICE_CATEGORIES } from "@/types/database";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Phase 2 database Zod validations", () => {
  it("accepts all 6 supported practice categories and rejects invalid ones", () => {
    for (const category of PRACTICE_CATEGORIES) {
      expect(practiceCategorySchema.safeParse(category).success).toBe(true);
      expect(createPracticeSessionSchema.safeParse({ category }).success).toBe(true);
    }

    expect(practiceCategorySchema.safeParse("sales_pitch").success).toBe(false);
    expect(createPracticeSessionSchema.safeParse({ category: "invalid" }).success).toBe(
      false,
    );
    expect(
      createPracticeSessionSchema.safeParse({
        category: "technical_interview",
        user_id: VALID_UUID,
      }).success,
    ).toBe(false);
  });

  it("enforces 0-100 integer score boundaries", () => {
    expect(scoreSchema.safeParse(0).success).toBe(true);
    expect(scoreSchema.safeParse(50).success).toBe(true);
    expect(scoreSchema.safeParse(100).success).toBe(true);

    expect(scoreSchema.safeParse(-1).success).toBe(false);
    expect(scoreSchema.safeParse(101).success).toBe(false);
    expect(scoreSchema.safeParse(88.5).success).toBe(false);
    expect(scoreSchema.safeParse(Number.NaN).success).toBe(false);
  });

  it("enforces duration and attempt number constraints", () => {
    expect(durationSecondsSchema.safeParse(0).success).toBe(true);
    expect(durationSecondsSchema.safeParse(3600).success).toBe(true);
    expect(durationSecondsSchema.safeParse(-1).success).toBe(false);
    expect(durationSecondsSchema.safeParse(3601).success).toBe(false);
    expect(durationSecondsSchema.safeParse(12.3).success).toBe(false);

    expect(attemptNumberSchema.safeParse(1).success).toBe(true);
    expect(attemptNumberSchema.safeParse(100).success).toBe(true);
    expect(attemptNumberSchema.safeParse(0).success).toBe(false);
    expect(attemptNumberSchema.safeParse(101).success).toBe(false);
  });

  it("validates session status updates and completed_at consistency", () => {
    expect(
      updatePracticeSessionSchema.safeParse({
        status: "completed",
        completed_at: "2026-11-29T08:00:00.000Z",
      }).success,
    ).toBe(true);

    expect(
      updatePracticeSessionSchema.safeParse({
        status: "completed",
      }).success,
    ).toBe(false);

    expect(
      updatePracticeSessionSchema.safeParse({
        status: "abandoned",
        completed_at: null,
      }).success,
    ).toBe(true);
  });

  it("supports partial speaking evaluation fields and rejects out-of-range scores", () => {
    expect(
      createSpeakingEvaluationSchema.safeParse({
        attempt_id: VALID_UUID,
        overall_score: 78,
        feedback_summary: null,
      }).success,
    ).toBe(true);

    expect(
      createSpeakingEvaluationSchema.safeParse({
        attempt_id: VALID_UUID,
        fluency_score: 105,
      }).success,
    ).toBe(false);
  });

  it("validates profile updates, practice attempts, and question bank queries strictly", () => {
    expect(
      profileUpdateSchema.safeParse({
        display_name: "Ananya",
        preferred_language: "hinglish",
        english_proficiency_level: "intermediate",
      }).success,
    ).toBe(true);
    expect(profileUpdateSchema.safeParse({ display_name: "   " }).success).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ preferred_language: "fr-FR" }).success,
    ).toBe(false);

    expect(
      createPracticeAttemptSchema.safeParse({
        session_id: VALID_UUID,
        prompt_text: "Tell me about your final-year project.",
        attempt_number: 1,
        duration_seconds: 45,
      }).success,
    ).toBe(true);
    expect(
      createPracticeAttemptSchema.safeParse({
        session_id: "not-a-uuid",
        prompt_text: "Prompt",
        attempt_number: 1,
      }).success,
    ).toBe(false);

    expect(
      practiceQuestionsQuerySchema.safeParse({
        category: "college_viva",
        difficulty: "beginner",
        language: "en-IN",
        limit: 10,
      }).success,
    ).toBe(true);
    expect(practiceQuestionsQuerySchema.safeParse({ limit: 100 }).success).toBe(false);
  });
});

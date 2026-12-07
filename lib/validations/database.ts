import { z } from "zod";
import {
  ENGLISH_PROFICIENCY_LEVELS,
  PRACTICE_CATEGORIES,
  PRACTICE_SESSION_STATUSES,
  PREFERRED_LANGUAGES,
  QUESTION_DIFFICULTIES,
} from "@/types/database";

export const uuidSchema = z.uuid("Must be a valid UUID.");

export const practiceCategorySchema = z.enum(PRACTICE_CATEGORIES);
export const practiceSessionStatusSchema = z.enum(PRACTICE_SESSION_STATUSES);
export const preferredLanguageSchema = z.enum(PREFERRED_LANGUAGES);
export const englishProficiencyLevelSchema = z.enum(ENGLISH_PROFICIENCY_LEVELS);
export const questionDifficultySchema = z.enum(QUESTION_DIFFICULTIES);

export const scoreSchema = z
  .number()
  .int("Score must be a whole number.")
  .min(0, "Score must be at least 0.")
  .max(100, "Score cannot exceed 100.");

export const durationSecondsSchema = z
  .number()
  .int("Duration must be an integer number of seconds.")
  .min(0, "Duration cannot be negative.")
  .max(3600, "Duration cannot exceed 3600 seconds.");

export const attemptNumberSchema = z
  .number()
  .int("Attempt number must be an integer.")
  .min(1, "Attempt number must be at least 1.")
  .max(100, "Attempt number cannot exceed 100.");

export const speakingGoalItemSchema = z
  .string()
  .trim()
  .min(1, "Speaking goal cannot be blank.")
  .max(80, "Speaking goal cannot exceed 80 characters.");

export const speakingGoalsSchema = z
  .array(speakingGoalItemSchema)
  .max(10, "You can select at most 10 speaking goals.")
  .refine(
    (items) => new Set(items.map((item) => item.toLowerCase())).size === items.length,
    "Duplicate speaking goals are not allowed.",
  );

export const onboardingFollowupQaItemSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    question: z.string().trim().min(3).max(240),
    inputType: z.enum(["chips", "text"]),
    options: z.array(z.string().trim().min(1).max(80)).max(6).optional(),
    answer: z.string().trim().max(300),
  })
  .strict();

export const profileUpdateSchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(1, "Display name cannot be blank.")
      .max(80, "Display name cannot exceed 80 characters.")
      .nullable()
      .optional(),
    preferred_language: preferredLanguageSchema.optional(),
    preferred_difficulty: questionDifficultySchema.optional(),
    preferred_category: practiceCategorySchema.nullable().optional(),
    english_proficiency_level: englishProficiencyLevelSchema.nullable().optional(),
    speaking_goals: speakingGoalsSchema.optional(),
    onboarding_completed: z.boolean().optional(),
    profession: z.string().trim().min(1).max(80).nullable().optional(),
    custom_profession: z.string().trim().min(1).max(80).nullable().optional(),
    onboarding_followup_qa: z.array(onboardingFollowupQaItemSchema).max(6).optional(),
    communication_challenges: speakingGoalsSchema.optional(),
    personalized_summary: z.string().trim().min(1).max(600).nullable().optional(),
    tutorial_completed: z.boolean().optional(),
  })
  .strict();

export const createPracticeSessionSchema = z
  .object({
    category: practiceCategorySchema,
    difficulty: questionDifficultySchema.nullable().optional(),
  })
  .strict();

export const updatePracticeSessionSchema = z
  .object({
    status: practiceSessionStatusSchema,
    completed_at: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine(
    (data) => data.status !== "completed" || Boolean(data.completed_at),
    "completed_at is required when marking a session as completed.",
  );

export const createPracticeAttemptSchema = z
  .object({
    session_id: uuidSchema,
    question_id: uuidSchema.nullable().optional(),
    prompt_text: z
      .string()
      .trim()
      .min(1, "Prompt text is required.")
      .max(2000, "Prompt text cannot exceed 2000 characters."),
    transcript: z
      .string()
      .max(20000, "Transcript cannot exceed 20000 characters.")
      .optional(),
    attempt_number: attemptNumberSchema,
    duration_seconds: durationSecondsSchema.nullable().optional(),
  })
  .strict();

export const updatePracticeAttemptSchema = z
  .object({
    transcript: z
      .string()
      .max(20000, "Transcript cannot exceed 20000 characters.")
      .optional(),
    transcript_language: z
      .string()
      .trim()
      .min(2, "Language tag must be at least 2 characters.")
      .max(32, "Language tag cannot exceed 32 characters.")
      .nullable()
      .optional(),
    duration_seconds: durationSecondsSchema.nullable().optional(),
  })
  .strict();

export const createSpeakingEvaluationSchema = z
  .object({
    attempt_id: uuidSchema,
    overall_score: scoreSchema.nullable().optional(),
    confidence_score: scoreSchema.nullable().optional(),
    clarity_score: scoreSchema.nullable().optional(),
    grammar_score: scoreSchema.nullable().optional(),
    fluency_score: scoreSchema.nullable().optional(),
    vocabulary_score: scoreSchema.nullable().optional(),
    feedback_summary: z
      .string()
      .max(4000, "Feedback summary cannot exceed 4000 characters.")
      .nullable()
      .optional(),
    strengths: z.array(z.string().trim().min(1).max(500)).max(20).optional(),
    improvement_suggestions: z
      .array(z.string().trim().min(1).max(500))
      .max(20)
      .optional(),
    improved_example_response: z
      .string()
      .max(8000, "Improved example response cannot exceed 8000 characters.")
      .nullable()
      .optional(),
  })
  .strict();

export const practiceQuestionsQuerySchema = z
  .object({
    category: practiceCategorySchema.optional(),
    difficulty: questionDifficultySchema.optional(),
    language: preferredLanguageSchema.optional(),
    limit: z.number().int().min(1).max(50).optional(),
  })
  .strict();

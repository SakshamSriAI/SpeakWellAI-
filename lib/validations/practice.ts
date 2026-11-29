import { z } from "zod";
import {
  practiceCategorySchema,
  practiceSessionStatusSchema,
  preferredLanguageSchema,
  questionDifficultySchema,
  uuidSchema,
} from "@/lib/validations/database";

export const createPracticeSessionBodySchema = z
  .object({
    category: practiceCategorySchema,
    difficulty: questionDifficultySchema.optional(),
    language: preferredLanguageSchema.optional(),
  })
  .strict();

export const createPracticeAttemptBodySchema = z
  .object({
    sessionId: uuidSchema,
    questionId: uuidSchema.optional(),
    promptText: z
      .string()
      .trim()
      .min(1, "Prompt text cannot be empty.")
      .max(2000, "Prompt text cannot exceed 2000 characters.")
      .optional(),
  })
  .strict()
  .refine(
    (data) => Boolean(data.questionId) || Boolean(data.promptText),
    "Either questionId or promptText is required.",
  );

export const practiceQuestionsSearchSchema = z
  .object({
    category: practiceCategorySchema.optional(),
    difficulty: questionDifficultySchema.optional(),
    language: preferredLanguageSchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  })
  .strict();

export const listPracticeSessionsQuerySchema = z
  .object({
    status: practiceSessionStatusSchema.optional(),
    category: practiceCategorySchema.optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  })
  .strict();

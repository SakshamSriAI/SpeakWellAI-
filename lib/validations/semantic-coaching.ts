import { z } from "zod";
import {
  practiceCategorySchema,
  preferredLanguageSchema,
  questionDifficultySchema,
  uuidSchema,
} from "@/lib/validations/database";

export const SEMANTIC_COACHING_CATEGORIES = [
  "answer_structure",
  "relevance",
  "specificity",
  "examples",
  "explanation",
  "clarity",
  "completeness",
  "repetition",
  "vocabulary_in_context",
] as const;

export const SEMANTIC_SUGGESTION_STATUSES = [
  "active",
  "addressed",
  "superseded",
  "dismissed",
] as const;

export const semanticCoachingRequestSchema = z
  .object({
    sessionId: uuidSchema.optional(),
    questionText: z.string().trim().min(3).max(600),
    category: practiceCategorySchema,
    difficulty: questionDifficultySchema.nullable().optional(),
    languageMode: preferredLanguageSchema,
    recentTranscript: z.string().trim().min(10).max(2500),
    earlierContextSummary: z.string().trim().max(800).nullable().optional(),
    previousSuggestions: z
      .array(
        z.object({
          category: z.enum(SEMANTIC_COACHING_CATEGORIES),
          topicKey: z.string().trim().min(1).max(64),
          message: z.string().trim().min(1).max(240),
          status: z.enum(SEMANTIC_SUGGESTION_STATUSES),
        }),
      )
      .max(8)
      .optional()
      .default([]),
    deliveryMetrics: z
      .object({
        wpm: z.number().finite().min(10).max(400).nullable(),
        pace: z.enum(["Slow", "Natural", "Fast"]).nullable(),
        fillerCount: z.number().int().min(0).max(500).nullable(),
        longPauseCount: z.number().int().min(0).max(500).nullable(),
      })
      .nullable()
      .optional(),
  })
  .strict();

export type SemanticCoachingRequestInput = z.infer<
  typeof semanticCoachingRequestSchema
>;

export const geminiSemanticCoachingOutputSchema = z
  .object({
    shouldSuggest: z.boolean(),
    category: z.enum(SEMANTIC_COACHING_CATEGORIES).optional(),
    topicKey: z.string().trim().min(1).max(64).optional(),
    title: z.string().trim().min(2).max(60).optional(),
    message: z.string().trim().min(10).max(220).optional(),
    reason: z.string().trim().min(8).max(180).optional(),
    evidence: z.string().trim().max(180).optional(),
    priority: z.enum(["low", "medium", "high"]).optional(),
    confidence: z.number().min(0).max(1).optional(),
    addressedPreviousTopicKeys: z
      .array(z.string().trim().min(1).max(64))
      .max(8)
      .optional()
      .default([]),
  })
  .strict();

export type GeminiSemanticCoachingOutput = z.infer<
  typeof geminiSemanticCoachingOutputSchema
>;

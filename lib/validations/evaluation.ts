import { z } from "zod";
import { liveInsightsSummarySchema } from "@/lib/services/live-insights.service";
import { ValidationError } from "@/lib/utils/errors";
import { scoreSchema, uuidSchema } from "@/lib/validations/database";

export const MIN_EVALUATION_TRANSCRIPT_CHARS = 15;
export const MIN_EVALUATION_TRANSCRIPT_WORDS = 3;
export const MAX_EVALUATION_TRANSCRIPT_CHARS = 12000;

export const evaluationRequestSchema = z
  .object({
    attemptId: uuidSchema,
    liveInsights: liveInsightsSummarySchema.nullable().optional(),
  })
  .strict();

const nonEmptyFeedbackItemSchema = z
  .string()
  .trim()
  .min(1, "Feedback item cannot be empty.")
  .max(500, "Feedback item cannot exceed 500 characters.");

export const geminiEvaluationOutputSchema = z
  .object({
    overall_score: scoreSchema,
    confidence_score: scoreSchema,
    clarity_score: scoreSchema,
    grammar_score: scoreSchema,
    fluency_score: scoreSchema,
    vocabulary_score: scoreSchema,
    feedback_summary: z
      .string()
      .trim()
      .min(10, "Feedback summary is too short.")
      .max(4000, "Feedback summary cannot exceed 4000 characters."),
    strengths: z
      .array(nonEmptyFeedbackItemSchema)
      .min(1, "At least one strength observation is required.")
      .max(10, "Strengths cannot exceed 10 items."),
    suggestions: z
      .array(nonEmptyFeedbackItemSchema)
      .min(1, "At least one actionable suggestion is required.")
      .max(10, "Suggestions cannot exceed 10 items."),
    improved_response: z
      .string()
      .trim()
      .min(5, "Improved response is too short.")
      .max(8000, "Improved response cannot exceed 8000 characters."),
  })
  .strict();

export type GeminiEvaluationOutput = z.infer<typeof geminiEvaluationOutputSchema>;

/**
 * Validates that a stored attempt transcript is present, meaningful, and within safe length limits.
 */
export function validateTranscriptForEvaluation(rawTranscript: string | null | undefined): string {
  const transcript = (rawTranscript ?? "").trim();

  if (transcript.length === 0) {
    throw new ValidationError(
      "Attempt does not have a transcript yet. Transcribe the recording before requesting evaluation.",
    );
  }

  if (transcript.length > MAX_EVALUATION_TRANSCRIPT_CHARS) {
    throw new ValidationError(
      `Transcript exceeds the maximum evaluation length of ${MAX_EVALUATION_TRANSCRIPT_CHARS} characters.`,
    );
  }

  const wordCount = transcript.split(/\s+/).filter(Boolean).length;
  if (
    transcript.length < MIN_EVALUATION_TRANSCRIPT_CHARS ||
    wordCount < MIN_EVALUATION_TRANSCRIPT_WORDS
  ) {
    throw new ValidationError(
      "Transcript is too short or incomplete for meaningful evaluation.",
    );
  }

  return transcript;
}

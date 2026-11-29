import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError, ERROR_CODES, ExternalServiceError } from "@/lib/utils/errors";
import { validateWithSchema } from "@/lib/validations/common";
import {
  createPracticeAttemptSchema,
  createPracticeSessionSchema,
  createSpeakingEvaluationSchema,
  practiceQuestionsQuerySchema,
  profileUpdateSchema,
  updatePracticeAttemptSchema,
  updatePracticeSessionSchema,
  uuidSchema,
} from "@/lib/validations/database";
import type {
  Database,
  PracticeAttemptRow,
  PracticeQuestionRow,
  PracticeSessionRow,
  ProfileRow,
  SpeakingEvaluationRow,
} from "@/types/database";

type TypedSupabaseClient = SupabaseClient<Database>;

function throwDbError(message: string, cause: unknown): never {
  throw new ExternalServiceError(ERROR_CODES.DATABASE_UNAVAILABLE, message, 503, {
    cause,
  });
}

/**
 * Ensures the authenticated (guest or upgraded) user has a profile row and returns it.
 */
export async function getOrCreateProfile(
  supabase: TypedSupabaseClient,
  userId: string,
): Promise<ProfileRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);

  const { data: existing, error: selectError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", validUserId)
    .maybeSingle();

  if (selectError) {
    throwDbError("Unable to load user profile.", selectError);
  }

  if (existing) {
    return existing;
  }

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert({ id: validUserId })
    .select("*")
    .single();

  if (insertError || !created) {
    throwDbError("Unable to create user profile.", insertError);
  }

  return created;
}

export async function updateOwnProfile(
  supabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<ProfileRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const updates = validateWithSchema(profileUpdateSchema, input);

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", validUserId)
    .select("*")
    .single();

  if (error || !data) {
    throwDbError("Unable to update user profile.", error);
  }

  return data;
}

export async function listActiveQuestions(
  supabase: TypedSupabaseClient,
  queryInput: unknown = {},
): Promise<PracticeQuestionRow[]> {
  const filters = validateWithSchema(practiceQuestionsQuerySchema, queryInput);

  let query = supabase
    .from("practice_questions")
    .select("*")
    .eq("is_active", true);

  if (filters.category) {
    query = query.eq("category", filters.category);
  }
  if (filters.difficulty) {
    query = query.eq("difficulty", filters.difficulty);
  }
  if (filters.language) {
    query = query.eq("language", filters.language);
  }

  const { data, error } = await query
    .order("created_at", { ascending: true })
    .limit(filters.limit ?? 20);
  if (error) {
    throwDbError("Unable to load practice questions.", error);
  }

  return data ?? [];
}

export async function createPracticeSession(
  supabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<PracticeSessionRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const payload = validateWithSchema(createPracticeSessionSchema, input);

  const { data, error } = await supabase
    .from("practice_sessions")
    .insert({
      user_id: validUserId,
      category: payload.category,
      status: "in_progress",
    })
    .select("*")
    .single();

  if (error || !data) {
    throwDbError("Unable to create practice session.", error);
  }

  return data;
}

export async function listUserPracticeSessions(
  supabase: TypedSupabaseClient,
  userId: string,
): Promise<PracticeSessionRow[]> {
  const validUserId = validateWithSchema(uuidSchema, userId);

  const { data, error } = await supabase
    .from("practice_sessions")
    .select("*")
    .eq("user_id", validUserId)
    .order("created_at", { ascending: false });

  if (error) {
    throwDbError("Unable to load practice sessions.", error);
  }

  return data ?? [];
}

export async function updatePracticeSessionStatus(
  supabase: TypedSupabaseClient,
  userId: string,
  sessionId: string,
  input: unknown,
): Promise<PracticeSessionRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, sessionId);
  const payload = validateWithSchema(updatePracticeSessionSchema, input);

  const { data, error } = await supabase
    .from("practice_sessions")
    .update({
      status: payload.status,
      completed_at: payload.completed_at ?? null,
    })
    .eq("id", validSessionId)
    .eq("user_id", validUserId)
    .select("*")
    .maybeSingle();

  if (error) {
    throwDbError("Unable to update practice session.", error);
  }

  if (!data) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "Practice session not found for the current user.",
      404,
    );
  }

  return data;
}

export async function createPracticeAttempt(
  supabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<PracticeAttemptRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const payload = validateWithSchema(createPracticeAttemptSchema, input);

  const { data, error } = await supabase
    .from("practice_attempts")
    .insert({
      session_id: payload.session_id,
      user_id: validUserId,
      question_id: payload.question_id ?? null,
      prompt_text: payload.prompt_text,
      transcript: payload.transcript ?? "",
      attempt_number: payload.attempt_number,
      duration_seconds: payload.duration_seconds ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throwDbError("Unable to save practice attempt.", error);
  }

  return data;
}

export async function getOwnedPracticeAttempt(
  supabase: TypedSupabaseClient,
  userId: string,
  attemptId: string,
): Promise<PracticeAttemptRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validAttemptId = validateWithSchema(uuidSchema, attemptId);

  const { data, error } = await supabase
    .from("practice_attempts")
    .select("*")
    .eq("id", validAttemptId)
    .eq("user_id", validUserId)
    .maybeSingle();

  if (error) {
    throwDbError("Unable to verify practice attempt ownership.", error);
  }

  if (!data) {
    throw new AppError(
      ERROR_CODES.NOT_FOUND,
      "Practice attempt not found for the current user.",
      404,
    );
  }

  return data;
}

export async function updatePracticeAttempt(
  supabase: TypedSupabaseClient,
  userId: string,
  attemptId: string,
  input: unknown,
): Promise<PracticeAttemptRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validAttemptId = validateWithSchema(uuidSchema, attemptId);
  const payload = validateWithSchema(updatePracticeAttemptSchema, input);

  const { data, error } = await supabase
    .from("practice_attempts")
    .update(payload)
    .eq("id", validAttemptId)
    .eq("user_id", validUserId)
    .select("*")
    .maybeSingle();

  if (error) {
    throwDbError("Unable to update practice attempt.", error);
  }

  if (!data) {
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "Practice attempt not found for the current user.",
      404,
    );
  }

  return data;
}

export async function listSessionAttempts(
  supabase: TypedSupabaseClient,
  userId: string,
  sessionId: string,
): Promise<PracticeAttemptRow[]> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, sessionId);

  const { data, error } = await supabase
    .from("practice_attempts")
    .select("*")
    .eq("session_id", validSessionId)
    .eq("user_id", validUserId)
    .order("attempt_number", { ascending: true });

  if (error) {
    throwDbError("Unable to load practice attempts.", error);
  }

  return data ?? [];
}

/**
 * Persists an AI evaluation using a privileged server-side (admin) client.
 * Client-side/browser roles only have SELECT access on speaking_evaluations.
 */
export async function saveSpeakingEvaluation(
  adminSupabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<SpeakingEvaluationRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const payload = validateWithSchema(createSpeakingEvaluationSchema, input);

  const { data, error } = await adminSupabase
    .from("speaking_evaluations")
    .insert({
      attempt_id: payload.attempt_id,
      user_id: validUserId,
      overall_score: payload.overall_score ?? null,
      confidence_score: payload.confidence_score ?? null,
      clarity_score: payload.clarity_score ?? null,
      grammar_score: payload.grammar_score ?? null,
      fluency_score: payload.fluency_score ?? null,
      vocabulary_score: payload.vocabulary_score ?? null,
      feedback_summary: payload.feedback_summary ?? null,
      strengths: payload.strengths ?? [],
      improvement_suggestions: payload.improvement_suggestions ?? [],
      improved_example_response: payload.improved_example_response ?? null,
    })
    .select("*")
    .single();

  if (error || !data) {
    throwDbError("Unable to save speaking evaluation.", error);
  }

  return data;
}

export async function getSpeakingEvaluationForAttempt(
  supabase: TypedSupabaseClient,
  userId: string,
  attemptId: string,
): Promise<SpeakingEvaluationRow | null> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validAttemptId = validateWithSchema(uuidSchema, attemptId);

  const { data, error } = await supabase
    .from("speaking_evaluations")
    .select("*")
    .eq("attempt_id", validAttemptId)
    .eq("user_id", validUserId)
    .maybeSingle();

  if (error) {
    throwDbError("Unable to load speaking evaluation.", error);
  }

  return data;
}

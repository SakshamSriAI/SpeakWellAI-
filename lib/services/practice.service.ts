import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeLiveInsightsSummary } from "@/lib/services/live-insights.service";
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
  PracticeCategory,
  PracticeQuestionRow,
  PracticeSessionRow,
  PreferredLanguage,
  ProfileRow,
  QuestionDifficulty,
  SpeakingEvaluationRow,
} from "@/types/database";
import { PREFERRED_LANGUAGES } from "@/types/database";
import {
  createPracticeAttemptBodySchema,
  createPracticeSessionBodySchema,
  listPracticeSessionsQuerySchema,
} from "@/lib/validations/practice";
import type {
  CreatePracticeSessionData,
  PracticeAttemptItem,
  PracticeQuestionItem,
  PracticeSessionDetailData,
  PracticeSessionSummary,
  SpeakingEvaluationData,
} from "@/types/api";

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
      ...(payload.difficulty ? { difficulty: payload.difficulty } : {}),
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
    if (error && "code" in error && error.code === "23505") {
      throw new AppError(
        ERROR_CODES.EVALUATION_ALREADY_EXISTS,
        "This practice attempt has already been evaluated.",
        409,
        { cause: error },
      );
    }
    throwDbError("Unable to save speaking evaluation.", error);
  }

  return data;
}

export interface PracticeAttemptEvaluationContext {
  category: PracticeCategory;
  difficulty: QuestionDifficulty | null;
  languageMode: PreferredLanguage;
}

function normalizeLanguageMode(
  rawLanguage: string | null | undefined,
): PreferredLanguage | null {
  if (!rawLanguage) {
    return null;
  }
  const trimmed = rawLanguage.trim();
  if ((PREFERRED_LANGUAGES as readonly string[]).includes(trimmed)) {
    return trimmed as PreferredLanguage;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("hi")) {
    return "hi-IN";
  }
  if (lower === "multi" || lower.includes("hinglish")) {
    return "hinglish";
  }
  if (lower.startsWith("en")) {
    return "en-IN";
  }
  return null;
}

export async function getPracticeAttemptEvaluationContext(
  supabase: TypedSupabaseClient,
  userId: string,
  attempt: Pick<PracticeAttemptRow, "session_id" | "transcript_language">,
): Promise<PracticeAttemptEvaluationContext> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, attempt.session_id);

  const [sessionResult, profileResult] = await Promise.all([
    supabase
      .from("practice_sessions")
      .select("category, difficulty")
      .eq("id", validSessionId)
      .eq("user_id", validUserId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("preferred_language")
      .eq("id", validUserId)
      .maybeSingle(),
  ]);

  if (sessionResult.error) {
    throwDbError("Unable to load practice session context.", sessionResult.error);
  }
  if (!sessionResult.data) {
    throw new AppError(
      ERROR_CODES.NOT_FOUND,
      "Practice session not found for the current user.",
      404,
    );
  }
  if (profileResult.error) {
    throwDbError("Unable to load user language preference.", profileResult.error);
  }

  const languageMode =
    profileResult.data?.preferred_language ??
    normalizeLanguageMode(attempt.transcript_language) ??
    "en-IN";

  return {
    category: sessionResult.data.category,
    difficulty: sessionResult.data.difficulty ?? null,
    languageMode,
  };
}

export async function saveAttemptLiveInsights(
  supabase: TypedSupabaseClient,
  userId: string,
  attemptId: string,
  liveInsights: Record<string, unknown>,
): Promise<void> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validAttemptId = validateWithSchema(uuidSchema, attemptId);

  const { error } = await supabase
    .from("practice_attempts")
    .update({ live_insights: liveInsights })
    .eq("id", validAttemptId)
    .eq("user_id", validUserId);

  if (error) {
    throwDbError("Unable to save live speaking insights.", error);
  }
}

export function mapSpeakingEvaluationRowToData(
  row: SpeakingEvaluationRow,
): SpeakingEvaluationData {
  return {
    id: row.id,
    attemptId: row.attempt_id,
    overall_score: row.overall_score ?? 0,
    confidence_score: row.confidence_score ?? 0,
    clarity_score: row.clarity_score ?? 0,
    grammar_score: row.grammar_score ?? 0,
    fluency_score: row.fluency_score ?? 0,
    vocabulary_score: row.vocabulary_score ?? 0,
    feedback_summary: row.feedback_summary ?? "",
    strengths: row.strengths,
    suggestions: row.improvement_suggestions,
    improved_response: row.improved_example_response ?? "",
    created_at: row.created_at,
  };
}

export function mapPracticeQuestionToItem(
  row: PracticeQuestionRow,
): PracticeQuestionItem {
  return {
    id: row.id,
    category: row.category,
    difficulty: row.difficulty,
    question_text: row.question_text,
    language: row.language,
  };
}

export function mapPracticeSessionToSummary(
  row: PracticeSessionRow,
): PracticeSessionSummary {
  return {
    id: row.id,
    category: row.category,
    difficulty: row.difficulty ?? null,
    status: row.status,
    started_at: row.started_at,
    completed_at: row.completed_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function mapPracticeAttemptToItem(
  row: PracticeAttemptRow,
  evaluation: SpeakingEvaluationData | null = null,
): PracticeAttemptItem {
  return {
    id: row.id,
    session_id: row.session_id,
    question_id: row.question_id,
    prompt_text: row.prompt_text,
    transcript: row.transcript,
    transcript_language: row.transcript_language,
    attempt_number: row.attempt_number,
    duration_seconds: row.duration_seconds,
    live_insights: sanitizeLiveInsightsSummary(row.live_insights),
    created_at: row.created_at,
    evaluation,
  };
}

export async function getOwnedPracticeSession(
  supabase: TypedSupabaseClient,
  userId: string,
  sessionId: string,
): Promise<PracticeSessionRow> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, sessionId);

  const { data, error } = await supabase
    .from("practice_sessions")
    .select("*")
    .eq("id", validSessionId)
    .eq("user_id", validUserId)
    .maybeSingle();

  if (error) {
    throwDbError("Unable to load practice session.", error);
  }

  if (!data) {
    throw new AppError(
      ERROR_CODES.NOT_FOUND,
      "Practice session not found for the current user.",
      404,
    );
  }

  return data;
}

export async function startPracticeSession(
  supabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<CreatePracticeSessionData> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const payload = validateWithSchema(createPracticeSessionBodySchema, input);

  let profile = await getOrCreateProfile(supabase, validUserId);
  if (payload.language && payload.language !== profile.preferred_language) {
    profile = await updateOwnProfile(supabase, validUserId, {
      preferred_language: payload.language,
    });
  }

  const effectiveLanguage = payload.language ?? profile.preferred_language;
  const sessionRow = await createPracticeSession(supabase, validUserId, {
    category: payload.category,
    ...(payload.difficulty ? { difficulty: payload.difficulty } : {}),
  });

  const matchingQuestions = await listActiveQuestions(supabase, {
    category: payload.category,
    ...(payload.difficulty ? { difficulty: payload.difficulty } : {}),
    language: effectiveLanguage,
    limit: 1,
  });

  return {
    session: mapPracticeSessionToSummary(sessionRow),
    language: effectiveLanguage,
    difficulty: payload.difficulty ?? null,
    suggestedQuestion: matchingQuestions[0]
      ? mapPracticeQuestionToItem(matchingQuestions[0])
      : null,
  };
}

export async function listUserPracticeSessionHistory(
  supabase: TypedSupabaseClient,
  userId: string,
  queryInput: unknown = {},
): Promise<PracticeSessionSummary[]> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const filters = validateWithSchema(listPracticeSessionsQuerySchema, queryInput);

  let query = supabase
    .from("practice_sessions")
    .select("*")
    .eq("user_id", validUserId);

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.category) {
    query = query.eq("category", filters.category);
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(filters.limit ?? 20);

  if (error) {
    throwDbError("Unable to load practice session history.", error);
  }

  return (data ?? []).map(mapPracticeSessionToSummary);
}

const MAX_ATTEMPT_INSERT_RETRIES = 3;

export async function createNextPracticeAttempt(
  supabase: TypedSupabaseClient,
  userId: string,
  input: unknown,
): Promise<PracticeAttemptItem> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const payload = validateWithSchema(createPracticeAttemptBodySchema, input);

  const session = await getOwnedPracticeSession(supabase, validUserId, payload.sessionId);

  if (session.status === "completed") {
    throw new AppError(
      ERROR_CODES.SESSION_ALREADY_COMPLETED,
      "Cannot create an attempt in a completed practice session.",
      409,
    );
  }

  if (session.status !== "in_progress") {
    throw new AppError(
      ERROR_CODES.SESSION_NOT_ACTIVE,
      "Cannot create an attempt in an inactive practice session.",
      409,
    );
  }

  let resolvedPromptText = payload.promptText ?? "";
  let resolvedQuestionId: string | null = null;

  if (payload.questionId) {
    const { data: question, error: questionError } = await supabase
      .from("practice_questions")
      .select("*")
      .eq("id", payload.questionId)
      .eq("is_active", true)
      .maybeSingle();

    if (questionError) {
      throwDbError("Unable to validate practice question.", questionError);
    }

    if (!question) {
      throw new AppError(
        ERROR_CODES.NOT_FOUND,
        "Active practice question not found.",
        404,
      );
    }

    resolvedQuestionId = question.id;
    resolvedPromptText = payload.promptText ?? question.question_text;
  }

  for (let attemptIdx = 0; attemptIdx < MAX_ATTEMPT_INSERT_RETRIES; attemptIdx++) {
    const { data: latestAttempt, error: latestError } = await supabase
      .from("practice_attempts")
      .select("attempt_number")
      .eq("session_id", session.id)
      .eq("user_id", validUserId)
      .order("attempt_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestError) {
      throwDbError("Unable to determine next attempt number.", latestError);
    }

    const nextAttemptNumber = (latestAttempt?.attempt_number ?? 0) + 1;
    if (nextAttemptNumber > 100) {
      throw new AppError(
        ERROR_CODES.VALIDATION_ERROR,
        "Maximum number of attempts (100) reached for this practice session.",
        400,
      );
    }

    const { data: created, error: insertError } = await supabase
      .from("practice_attempts")
      .insert({
        session_id: session.id,
        user_id: validUserId,
        question_id: resolvedQuestionId,
        prompt_text: resolvedPromptText,
        transcript: "",
        attempt_number: nextAttemptNumber,
        duration_seconds: null,
      })
      .select("*")
      .single();

    if (!insertError && created) {
      return mapPracticeAttemptToItem(created, null);
    }

    if (insertError && "code" in insertError && insertError.code === "23505") {
      // Concurrent attempt creation collided on (session_id, attempt_number); retry.
      continue;
    }

    throwDbError("Unable to create practice attempt.", insertError);
  }

  throw new AppError(
    ERROR_CODES.SESSION_NOT_ACTIVE,
    "Unable to allocate attempt number due to concurrent updates. Please retry.",
    409,
  );
}

export async function completePracticeSession(
  supabase: TypedSupabaseClient,
  userId: string,
  sessionId: string,
): Promise<PracticeSessionSummary> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, sessionId);

  const session = await getOwnedPracticeSession(supabase, validUserId, validSessionId);

  if (session.status === "completed") {
    throw new AppError(
      ERROR_CODES.SESSION_ALREADY_COMPLETED,
      "Practice session is already completed.",
      409,
    );
  }

  if (session.status !== "in_progress") {
    throw new AppError(
      ERROR_CODES.SESSION_NOT_ACTIVE,
      "Only in-progress practice sessions can be completed.",
      409,
    );
  }

  const completedAt = new Date().toISOString();
  const { data: updated, error } = await supabase
    .from("practice_sessions")
    .update({
      status: "completed",
      completed_at: completedAt,
    })
    .eq("id", validSessionId)
    .eq("user_id", validUserId)
    .eq("status", "in_progress")
    .select("*")
    .maybeSingle();

  if (error) {
    throwDbError("Unable to complete practice session.", error);
  }

  if (!updated) {
    throw new AppError(
      ERROR_CODES.SESSION_ALREADY_COMPLETED,
      "Practice session is already completed or no longer active.",
      409,
    );
  }

  return mapPracticeSessionToSummary(updated);
}

export async function getOwnedPracticeSessionDetail(
  supabase: TypedSupabaseClient,
  userId: string,
  sessionId: string,
): Promise<PracticeSessionDetailData> {
  const validUserId = validateWithSchema(uuidSchema, userId);
  const validSessionId = validateWithSchema(uuidSchema, sessionId);

  const session = await getOwnedPracticeSession(supabase, validUserId, validSessionId);
  const attempts = await listSessionAttempts(supabase, validUserId, validSessionId);

  const evaluationByAttemptId = new Map<string, SpeakingEvaluationData>();
  if (attempts.length > 0) {
    const attemptIds = attempts.map((attempt) => attempt.id);
    const { data: evaluations, error: evalError } = await supabase
      .from("speaking_evaluations")
      .select("*")
      .in("attempt_id", attemptIds)
      .eq("user_id", validUserId);

    if (evalError) {
      throwDbError("Unable to load evaluations for practice session.", evalError);
    }

    for (const row of evaluations ?? []) {
      evaluationByAttemptId.set(row.attempt_id, mapSpeakingEvaluationRowToData(row));
    }
  }

  return {
    session: mapPracticeSessionToSummary(session),
    attempts: attempts.map((attempt) =>
      mapPracticeAttemptToItem(attempt, evaluationByAttemptId.get(attempt.id) ?? null),
    ),
  };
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

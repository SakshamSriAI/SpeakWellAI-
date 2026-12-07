import type {
  ApiResponse,
  CompletePracticeSessionData,
  CreatePracticeAttemptData,
  CreatePracticeSessionData,
  EvaluationResultData,
  PracticeAttemptItem,
  PracticeQuestionsData,
  PracticeQuestionItem,
  PracticeSessionDetailData,
  PracticeSessionHistoryData,
  PersonalLearningPathData,
  ProgressDashboardData,
  SessionStatusData,
  SpeakingEvaluationData,
  TranscriptionResultData,
  UserProfileData,
} from "@/types/api";
import {
  PracticeApiError,
  type AnalysisResult,
  type AttemptComparisonData,
  type CreateAttemptInput,
  type CreateAttemptResult,
  type DifficultyLevel,
  type EvaluateAttemptInput,
  type LanguageMode,
  type LiveInsightsSummary,
  type PracticeCategoryId,
  type PracticeQuestion,
  type PracticeService,
  type PracticeSessionListItem,
  type RecordedAudioPayload,
  type StartSessionInput,
  type StartSessionResult,
  type SubmitRecordingInput,
  type TranscriptionPreview,
  type UpdateProfileInput,
  type UserProfile,
} from "@/types/practice-ui";
import {
  getCategories,
  getCategoryById,
  getQuestionById,
  getQuestionsByCategory,
  getRecommendedQuestion,
} from "./mock-practice-service";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_DURATION_SECONDS = 180;

let inFlightSessionPromise: Promise<void> | null = null;
let sessionInitialized = false;
let sessionRateLimitUntilMs = 0;
let sessionRateLimitRetryAfterSeconds = 0;

export function resetSessionClientCache(): void {
  inFlightSessionPromise = null;
  sessionInitialized = false;
  sessionRateLimitUntilMs = 0;
  sessionRateLimitRetryAfterSeconds = 0;
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const parsed = Number(headerValue);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

async function parseEnvelope<T>(response: Response): Promise<T> {
  let json: ApiResponse<T> | null = null;
  try {
    json = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new PracticeApiError(
      "INVALID_RESPONSE",
      "The server returned an unreadable response. Please try again.",
      response.status,
      parseRetryAfter(response.headers.get("Retry-After")),
    );
  }

  if (!response.ok || !json || !json.success) {
    const code = json && !json.success ? json.error.code : "HTTP_ERROR";
    const message =
      json && !json.success
        ? json.error.message
        : `Request failed with status ${response.status}.`;
    throw new PracticeApiError(
      code,
      message,
      response.status,
      parseRetryAfter(response.headers.get("Retry-After")),
    );
  }

  return json.data;
}

async function ensureGuestSession(): Promise<void> {
  if (sessionInitialized) return;

  const now = Date.now();
  if (now < sessionRateLimitUntilMs) {
    const remaining = Math.max(
      1,
      Math.ceil((sessionRateLimitUntilMs - now) / 1000) ||
        sessionRateLimitRetryAfterSeconds,
    );
    throw new PracticeApiError(
      "RATE_LIMITED",
      `Too many requests. Please wait ${remaining} seconds before trying again.`,
      429,
      remaining,
    );
  }

  if (inFlightSessionPromise) return inFlightSessionPromise;

  inFlightSessionPromise = (async () => {
    try {
      const checkRes = await fetch("/api/session", {
        method: "GET",
        credentials: "same-origin",
      });
      const statusData = await parseEnvelope<SessionStatusData>(checkRes);
      if (statusData.authenticated) {
        sessionInitialized = true;
        sessionRateLimitUntilMs = 0;
        return;
      }

      const initRes = await fetch("/api/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      await parseEnvelope<SessionStatusData>(initRes);
      sessionInitialized = true;
      sessionRateLimitUntilMs = 0;
    } catch (err) {
      if (
        err instanceof PracticeApiError &&
        (err.status === 429 || err.code === "RATE_LIMITED")
      ) {
        const waitSeconds = err.retryAfterSeconds ?? 5;
        sessionRateLimitRetryAfterSeconds = waitSeconds;
        sessionRateLimitUntilMs = Date.now() + waitSeconds * 1000;
      }
      throw err;
    } finally {
      inFlightSessionPromise = null;
    }
  })();

  return inFlightSessionPromise;
}

async function fetchWithSessionRetry<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  allowRetry = true,
): Promise<T> {
  await ensureGuestSession();

  let response: Response;
  try {
    response = await fetch(input, {
      ...init,
      credentials: "same-origin",
    });
  } catch {
    throw new PracticeApiError(
      "NETWORK_ERROR",
      "Unable to reach the server. Check your internet connection and try again.",
      0,
    );
  }

  if (response.status === 401 && allowRetry) {
    sessionInitialized = false;
    await ensureGuestSession();
    return fetchWithSessionRetry<T>(input, init, false);
  }

  return parseEnvelope<T>(response);
}

function mapBackendQuestion(item: PracticeQuestionItem): PracticeQuestion {
  const category = getCategoryById(item.category);
  return {
    id: item.id,
    categoryId: category.id,
    difficulty: item.difficulty,
    prompt: item.question_text,
    guidance:
      "Speak naturally in your own words. Focus on your main point first, then add one supporting detail.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
    isBackendQuestion: true,
  };
}

function computeDerivedWpm(
  transcript: string,
  durationSeconds: number | null | undefined,
): number | null {
  if (!durationSeconds || durationSeconds <= 0) return null;
  const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount === 0) return null;
  return Math.round((wordCount / durationSeconds) * 60);
}

function mapEvaluationToAnalysisResult(params: {
  attemptId: string;
  sessionId?: string;
  questionId: string;
  promptText?: string;
  attemptNumber: number;
  transcript: string;
  durationSeconds?: number | null;
  detectedLanguage?: string | null;
  liveInsights?: LiveInsightsSummary | null;
  evaluation: SpeakingEvaluationData;
}): AnalysisResult {
  const derivedWpm =
    params.liveInsights?.estimatedWpm ??
    computeDerivedWpm(params.transcript, params.durationSeconds);

  const paceLabel =
    params.liveInsights?.estimatedWpm !== null &&
    params.liveInsights?.estimatedWpm !== undefined
      ? `${params.liveInsights.estimatedWpm} WPM · ${params.liveInsights.pace ?? "Measured"}`
      : derivedWpm !== null
        ? `${derivedWpm} wpm (frontend-derived)`
        : null;

  const pauseCount = params.liveInsights?.longPauseCount ?? null;
  const pauseSummary =
    pauseCount !== null
      ? `${pauseCount} long ${pauseCount === 1 ? "pause" : "pauses"} (≥ 1s)`
      : null;

  return {
    id: params.evaluation.id,
    attemptId: params.attemptId,
    sessionId: params.sessionId,
    questionId: params.questionId,
    promptText: params.promptText,
    attemptNumber: params.attemptNumber,
    isDemoData: false,
    transcriptText: params.transcript,
    transcriptTokens: [{ text: params.transcript, kind: "normal" }],
    fillerCount: params.liveInsights?.fillerCount ?? null,
    pauseCount,
    pauseSummary,
    speakingPaceLabel: paceLabel,
    derivedWpm,
    durationSeconds: params.durationSeconds ?? null,
    detectedLanguage: params.detectedLanguage ?? null,
    liveInsights: params.liveInsights ?? null,
    scores: {
      overall: params.evaluation.overall_score,
      confidence: params.evaluation.confidence_score,
      clarity: params.evaluation.clarity_score,
      grammar: params.evaluation.grammar_score,
      fluency: params.evaluation.fluency_score,
      vocabulary: params.evaluation.vocabulary_score,
    },
    strengths: params.evaluation.strengths,
    clarityFeedback: params.evaluation.feedback_summary,
    suggestions: params.evaluation.suggestions,
    improvedAnswer: params.evaluation.improved_response,
  };
}

function mapAttemptItemToAnalysisResult(
  item: PracticeAttemptItem,
  fallbackQuestionId: string,
): AnalysisResult {
  const evaluation = item.evaluation;
  if (!evaluation) {
    return {
      id: item.id,
      attemptId: item.id,
      sessionId: item.session_id,
      questionId: item.question_id ?? fallbackQuestionId,
      promptText: item.prompt_text,
      attemptNumber: item.attempt_number,
      isDemoData: false,
      transcriptText: item.transcript,
      transcriptTokens: item.transcript
        ? [{ text: item.transcript, kind: "normal" }]
        : [],
      fillerCount: null,
      pauseCount: null,
      pauseSummary: null,
      speakingPaceLabel: null,
      derivedWpm: computeDerivedWpm(item.transcript, item.duration_seconds),
      durationSeconds: item.duration_seconds,
      detectedLanguage: item.transcript_language,
      liveInsights: item.live_insights ?? null,
      clarityFeedback: "Evaluation is not available for this attempt yet.",
      suggestions: [],
      improvedAnswer: "",
    };
  }

  return mapEvaluationToAnalysisResult({
    attemptId: item.id,
    sessionId: item.session_id,
    questionId: item.question_id ?? fallbackQuestionId,
    promptText: item.prompt_text,
    attemptNumber: item.attempt_number,
    transcript: item.transcript,
    durationSeconds: item.duration_seconds,
    detectedLanguage: item.transcript_language,
    liveInsights: item.live_insights ?? null,
    evaluation,
  });
}

export const apiPracticeService: PracticeService = {
  mode: "api",
  getCategories,
  getCategoryById,
  getQuestionsByCategory,
  getQuestionById,
  getRecommendedQuestion,
  ensureGuestSession,

  async fetchQuestions(
    categoryId?: PracticeCategoryId,
    languageMode?: LanguageMode,
    difficulty?: DifficultyLevel,
  ): Promise<PracticeQuestion[]> {
    const params = new URLSearchParams();
    if (categoryId) {
      params.set("category", getCategoryById(categoryId).backendCategory);
    }
    if (languageMode) {
      params.set("language", languageMode);
    }
    if (difficulty) {
      params.set("difficulty", difficulty);
    }
    params.set("limit", "20");

    const data = await fetchWithSessionRetry<PracticeQuestionsData>(
      `/api/practice/questions?${params.toString()}`,
      { method: "GET" },
    );
    return data.questions.map(mapBackendQuestion);
  },

  async startSession(input: StartSessionInput): Promise<StartSessionResult> {
    const category = getCategoryById(input.categoryId);
    const data = await fetchWithSessionRetry<CreatePracticeSessionData>(
      "/api/practice/sessions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: category.backendCategory,
          language: input.languageMode,
          ...(input.difficulty ? { difficulty: input.difficulty } : {}),
        }),
      },
    );

    return {
      sessionId: data.session.id,
      difficulty: data.session.difficulty ?? data.difficulty ?? null,
      suggestedQuestion: data.suggestedQuestion
        ? mapBackendQuestion(data.suggestedQuestion)
        : null,
    };
  },

  async createAttempt(input: CreateAttemptInput): Promise<CreateAttemptResult> {
    const bodyPayload: { questionId?: string; promptText?: string } = {};
    if (input.questionId) {
      bodyPayload.questionId = input.questionId;
    }
    if (input.promptText) {
      bodyPayload.promptText = input.promptText;
    }

    const data = await fetchWithSessionRetry<CreatePracticeAttemptData>(
      `/api/practice/sessions/${encodeURIComponent(input.sessionId)}/attempts`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      },
    );

    return {
      attemptId: data.attempt.id,
      attemptNumber: data.attempt.attempt_number,
      promptText: data.attempt.prompt_text,
      questionId: data.attempt.question_id,
    };
  },

  async transcribeAttempt(input: {
    attemptId: string;
    audio: RecordedAudioPayload;
    languageMode: LanguageMode;
  }): Promise<TranscriptionPreview> {
    if (input.audio.blob.size <= 0) {
      throw new PracticeApiError(
        "VALIDATION_ERROR",
        "No audio was captured. Please record your answer again.",
        400,
      );
    }
    if (input.audio.blob.size > MAX_AUDIO_BYTES) {
      throw new PracticeApiError(
        "PAYLOAD_TOO_LARGE",
        "Your recording exceeds the 10 MB upload limit. Please record a shorter response.",
        413,
      );
    }
    if (input.audio.durationSeconds > MAX_DURATION_SECONDS) {
      throw new PracticeApiError(
        "VALIDATION_ERROR",
        "Recordings cannot exceed 180 seconds. Please keep your answer under 3 minutes.",
        400,
      );
    }

    const baseMime = input.audio.mimeType.split(";")[0]?.trim() || "audio/webm";
    const ext = baseMime.includes("mp4")
      ? "m4a"
      : baseMime.includes("ogg")
        ? "ogg"
        : baseMime.includes("wav")
          ? "wav"
          : "webm";

    const formData = new FormData();
    formData.append("audio", input.audio.blob, `recording.${ext}`);
    formData.append("attemptId", input.attemptId);
    formData.append("languageMode", input.languageMode);
    if (input.audio.durationSeconds > 0) {
      formData.append("durationSeconds", String(input.audio.durationSeconds));
    }

    const transcriptionData = await fetchWithSessionRetry<TranscriptionResultData>(
      "/api/transcription",
      {
        method: "POST",
        body: formData,
      },
    );

    if (transcriptionData.transcription.isEmptySpeech) {
      throw new PracticeApiError(
        "EMPTY_SPEECH",
        "We couldn't hear any speech in that recording. Please speak a little closer to the mic and try again.",
        400,
      );
    }

    return {
      attemptId: input.attemptId,
      transcript: transcriptionData.transcription.transcript,
      durationSeconds: transcriptionData.transcription.durationSeconds,
      detectedLanguage: transcriptionData.transcription.detectedLanguage,
    };
  },

  async evaluateAttempt(input: EvaluateAttemptInput): Promise<AnalysisResult> {
    const evaluationData = await fetchWithSessionRetry<EvaluationResultData>(
      "/api/evaluation",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId: input.attemptId,
          ...(input.liveInsights !== undefined
            ? { liveInsights: input.liveInsights }
            : {}),
        }),
      },
    );

    return mapEvaluationToAnalysisResult({
      attemptId: input.attemptId,
      sessionId: input.sessionId,
      questionId: input.questionId,
      attemptNumber: input.attemptNumber,
      transcript: input.transcript,
      durationSeconds: input.durationSeconds,
      detectedLanguage: input.detectedLanguage,
      liveInsights: input.liveInsights ?? null,
      evaluation: evaluationData.evaluation,
    });
  },

  async submitRecordingAndEvaluate(
    input: SubmitRecordingInput,
  ): Promise<AnalysisResult> {
    const transcription = await this.transcribeAttempt({
      attemptId: input.attemptId,
      audio: input.audio,
      languageMode: input.languageMode,
    });

    return this.evaluateAttempt({
      attemptId: input.attemptId,
      sessionId: input.sessionId,
      questionId: input.questionId,
      attemptNumber: input.attemptNumber,
      transcript: transcription.transcript,
      durationSeconds: transcription.durationSeconds,
      detectedLanguage: transcription.detectedLanguage,
    });
  },

  async getSessionDetail(
    sessionId: string,
    fallbackQuestionId = "",
  ): Promise<AttemptComparisonData> {
    const detail = await fetchWithSessionRetry<PracticeSessionDetailData>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}`,
      { method: "GET" },
    );

    const attempts = detail.attempts;
    if (attempts.length === 0) {
      throw new PracticeApiError(
        "NOT_FOUND",
        "No attempts found for this practice session yet.",
        404,
      );
    }

    const firstAttempt = attempts[0];
    const secondAttempt = attempts.length > 1 ? attempts[attempts.length - 1] : null;

    const first = mapAttemptItemToAnalysisResult(firstAttempt, fallbackQuestionId);
    const second = secondAttempt
      ? mapAttemptItemToAnalysisResult(secondAttempt, fallbackQuestionId)
      : null;

    let improvementSummary: string | null = null;
    if (first.scores && second?.scores) {
      const delta = second.scores.overall - first.scores.overall;
      improvementSummary =
        delta > 0
          ? `Overall score moved from ${first.scores.overall} to ${second.scores.overall} (+${delta}) between attempt ${first.attemptNumber} and attempt ${second.attemptNumber}.`
          : `Compare both recorded attempts side by side—focus on clarity (${first.scores.clarity} → ${second.scores.clarity}) and fluency (${first.scores.fluency} → ${second.scores.fluency}).`;
    }

    return {
      sessionId: detail.session.id,
      sessionStatus: detail.session.status,
      sessionDifficulty: detail.session.difficulty ?? null,
      questionId: first.questionId,
      first,
      second,
      improvementSummary,
      isDemoData: false,
    };
  },

  async listSessions(limit = 6): Promise<PracticeSessionListItem[]> {
    const safeLimit = Math.max(1, Math.min(50, Math.round(limit)));
    const history = await fetchWithSessionRetry<PracticeSessionHistoryData>(
      `/api/practice/sessions?limit=${safeLimit}`,
      { method: "GET" },
    );

    return history.sessions.map((item) => {
      const category = getCategoryById(item.category);
      return {
        id: item.id,
        categoryId: category.id,
        categoryTitle: category.title,
        difficulty: item.difficulty ?? null,
        status: item.status,
        startedAt: item.started_at,
        completedAt: item.completed_at ?? null,
        attemptCount: null,
        overallScore: null,
        isDemoData: false,
      };
    });
  },

  async getProfile(): Promise<UserProfile> {
    const data = await fetchWithSessionRetry<UserProfileData>("/api/profile", {
      method: "GET",
    });

    return {
      id: data.id,
      email: data.email,
      isAnonymous: data.isAnonymous,
      displayName: data.displayName,
      preferredLanguage: data.preferredLanguage,
      preferredDifficulty: data.preferredDifficulty,
      preferredCategory: data.preferredCategory
        ? getCategoryById(data.preferredCategory).id
        : null,
      englishProficiencyLevel: data.englishProficiencyLevel ?? null,
      speakingGoals: Array.isArray(data.speakingGoals) ? data.speakingGoals : [],
      onboardingCompleted: Boolean(data.onboardingCompleted),
      profession: data.profession ?? null,
      customProfession: data.customProfession ?? null,
      onboardingFollowupQa: Array.isArray(data.onboardingFollowupQa)
        ? data.onboardingFollowupQa
        : [],
      communicationChallenges: Array.isArray(data.communicationChallenges)
        ? data.communicationChallenges
        : [],
      personalizedSummary: data.personalizedSummary ?? null,
      tutorialCompleted: Boolean(data.tutorialCompleted),
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  },

  async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
    const body: Record<string, unknown> = {};
    if (input.displayName !== undefined) {
      body.display_name = input.displayName;
    }
    if (input.preferredLanguage !== undefined) {
      body.preferred_language = input.preferredLanguage;
    }
    if (input.preferredDifficulty !== undefined) {
      body.preferred_difficulty = input.preferredDifficulty;
    }
    if (input.preferredCategory !== undefined) {
      body.preferred_category = input.preferredCategory
        ? getCategoryById(input.preferredCategory).backendCategory
        : null;
    }
    if (input.englishProficiencyLevel !== undefined) {
      body.english_proficiency_level = input.englishProficiencyLevel;
    }
    if (input.speakingGoals !== undefined) {
      body.speaking_goals = input.speakingGoals;
    }
    if (input.onboardingCompleted !== undefined) {
      body.onboarding_completed = input.onboardingCompleted;
    }
    if (input.profession !== undefined) {
      body.profession = input.profession;
    }
    if (input.customProfession !== undefined) {
      body.custom_profession = input.customProfession;
    }
    if (input.onboardingFollowupQa !== undefined) {
      body.onboarding_followup_qa = input.onboardingFollowupQa;
    }
    if (input.communicationChallenges !== undefined) {
      body.communication_challenges = input.communicationChallenges;
    }
    if (input.personalizedSummary !== undefined) {
      body.personalized_summary = input.personalizedSummary;
    }
    if (input.tutorialCompleted !== undefined) {
      body.tutorial_completed = input.tutorialCompleted;
    }

    const data = await fetchWithSessionRetry<UserProfileData>("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    return {
      id: data.id,
      email: data.email,
      isAnonymous: data.isAnonymous,
      displayName: data.displayName,
      preferredLanguage: data.preferredLanguage,
      preferredDifficulty: data.preferredDifficulty,
      preferredCategory: data.preferredCategory
        ? getCategoryById(data.preferredCategory).id
        : null,
      englishProficiencyLevel: data.englishProficiencyLevel ?? null,
      speakingGoals: Array.isArray(data.speakingGoals) ? data.speakingGoals : [],
      onboardingCompleted: Boolean(data.onboardingCompleted),
      profession: data.profession ?? null,
      customProfession: data.customProfession ?? null,
      onboardingFollowupQa: Array.isArray(data.onboardingFollowupQa)
        ? data.onboardingFollowupQa
        : [],
      communicationChallenges: Array.isArray(data.communicationChallenges)
        ? data.communicationChallenges
        : [],
      personalizedSummary: data.personalizedSummary ?? null,
      tutorialCompleted: Boolean(data.tutorialCompleted),
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  },

  async getProgress(tzOffsetMinutes?: number): Promise<ProgressDashboardData> {
    const offset =
      typeof tzOffsetMinutes === "number" && Number.isInteger(tzOffsetMinutes)
        ? tzOffsetMinutes
        : new Date().getTimezoneOffset();
    return fetchWithSessionRetry<ProgressDashboardData>(
      `/api/progress?tzOffset=${encodeURIComponent(String(offset))}`,
      {
        method: "GET",
      },
    );
  },

  async getLearningPath(): Promise<PersonalLearningPathData> {
    return fetchWithSessionRetry<PersonalLearningPathData>(
      "/api/learning-path",
      {
        method: "GET",
      },
    );
  },

  async completeSession(sessionId: string): Promise<void> {
    await fetchWithSessionRetry<CompletePracticeSessionData>(
      `/api/practice/sessions/${encodeURIComponent(sessionId)}/complete`,
      {
        method: "POST",
      },
    );
  },

  async getAnalysisResult(): Promise<AnalysisResult> {
    throw new PracticeApiError(
      "UNSUPPORTED_OPERATION",
      "Use getSessionDetail or submitRecordingAndEvaluate in real API mode.",
      400,
    );
  },

  async getAttemptComparison(): Promise<AttemptComparisonData> {
    throw new PracticeApiError(
      "UNSUPPORTED_OPERATION",
      "Use getSessionDetail(sessionId) in real API mode.",
      400,
    );
  },
};

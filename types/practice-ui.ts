import type {
  EnglishProficiencyLevel,
  OnboardingFollowupQA,
  PracticeCategory as BackendPracticeCategory,
} from "./database";

export type PracticeCategoryId =
  | "technical-interview"
  | "hr-interview"
  | "college-viva"
  | "presentation"
  | "workplace-communication"
  | "everyday-conversation";

export type LanguageMode = "en-IN" | "hi-IN" | "hinglish";

export type DifficultyLevel = "beginner" | "intermediate" | "advanced";

export interface PracticeCategory {
  id: PracticeCategoryId;
  backendCategory: BackendPracticeCategory;
  title: string;
  shortLabel: string;
  description: string;
  questionCount: number;
}

export interface PracticeQuestion {
  id: string;
  categoryId: PracticeCategoryId;
  difficulty?: DifficultyLevel;
  prompt: string;
  guidance: string;
  suggestedDurationSeconds: number;
  languagesNote: string;
  isBackendQuestion?: boolean;
}

export type RecordingState =
  | "idle"
  | "preparing"
  | "requesting-permission"
  | "recording"
  | "recorded"
  | "permission-denied"
  | "unsupported"
  | "error";

export interface RecordedAudioPayload {
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
  objectUrl: string;
}

export interface Attempt {
  attemptNumber: number;
  questionId: string;
  durationSeconds: number;
  audioUrl?: string;
  mimeType?: string;
  recordedAtIso: string;
  isDemoData: boolean;
}

export interface TranscriptToken {
  text: string;
  kind: "normal" | "filler" | "pause" | "repetition";
}

export interface PracticeScores {
  overall: number;
  confidence: number;
  clarity: number;
  grammar: number;
  fluency: number;
  vocabulary: number;
}

export interface AnalysisResult {
  id: string;
  attemptId?: string;
  sessionId?: string;
  questionId: string;
  promptText?: string;
  attemptNumber: number;
  isDemoData: boolean;
  demoNotice?: string;
  transcriptText: string;
  transcriptTokens: TranscriptToken[];
  fillerCount: number | null;
  pauseCount: number | null;
  pauseSummary: string | null;
  speakingPaceLabel: string | null;
  derivedWpm?: number | null;
  durationSeconds?: number | null;
  detectedLanguage?: string | null;
  liveInsights?: LiveInsightsSummary | null;
  scores?: PracticeScores;
  strengths?: string[];
  clarityFeedback: string;
  suggestions: string[];
  improvedAnswer: string;
}

export interface AttemptComparisonData {
  sessionId?: string;
  sessionStatus?: "in_progress" | "completed" | "abandoned";
  sessionDifficulty?: DifficultyLevel | null;
  questionId: string;
  first: AnalysisResult;
  second: AnalysisResult | null;
  improvementSummary: string | null;
  isDemoData: boolean;
}

export interface SubmitAttemptInput {
  questionId: string;
  attemptNumber: 1 | 2;
  audio?: RecordedAudioPayload | null;
}

export interface StartSessionInput {
  categoryId: PracticeCategoryId;
  languageMode: LanguageMode;
  difficulty?: DifficultyLevel;
}

export interface StartSessionResult {
  sessionId: string;
  difficulty?: DifficultyLevel | null;
  suggestedQuestion: PracticeQuestion | null;
}

export interface CreateAttemptInput {
  sessionId: string;
  questionId?: string;
  promptText?: string;
}

export interface CreateAttemptResult {
  attemptId: string;
  attemptNumber: number;
  promptText: string;
  questionId: string | null;
}

export interface SubmitRecordingInput {
  attemptId: string;
  sessionId: string;
  questionId: string;
  attemptNumber: number;
  audio: RecordedAudioPayload;
  languageMode: LanguageMode;
}

export interface TranscriptionPreview {
  attemptId: string;
  transcript: string;
  durationSeconds: number;
  detectedLanguage: string | null;
}

export interface PracticeSessionListItem {
  id: string;
  categoryId: PracticeCategoryId;
  categoryTitle: string;
  difficulty?: DifficultyLevel | null;
  status: "in_progress" | "completed" | "abandoned";
  startedAt: string;
  completedAt: string | null;
  attemptCount?: number | null;
  overallScore?: number | null;
  isDemoData: boolean;
}

export interface UserProfile {
  id: string;
  email: string | null;
  isAnonymous: boolean;
  displayName: string | null;
  preferredLanguage: LanguageMode;
  preferredDifficulty: DifficultyLevel;
  preferredCategory: PracticeCategoryId | null;
  englishProficiencyLevel?: EnglishProficiencyLevel | null;
  speakingGoals?: string[];
  onboardingCompleted?: boolean;
  profession?: string | null;
  customProfession?: string | null;
  onboardingFollowupQa?: OnboardingFollowupQA[];
  communicationChallenges?: string[];
  personalizedSummary?: string | null;
  tutorialCompleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileInput {
  displayName?: string | null;
  preferredLanguage?: LanguageMode;
  preferredDifficulty?: DifficultyLevel;
  preferredCategory?: PracticeCategoryId | null;
  englishProficiencyLevel?: EnglishProficiencyLevel | null;
  speakingGoals?: string[];
  onboardingCompleted?: boolean;
  profession?: string | null;
  customProfession?: string | null;
  onboardingFollowupQa?: OnboardingFollowupQA[];
  communicationChallenges?: string[];
  personalizedSummary?: string | null;
  tutorialCompleted?: boolean;
}

export interface EvaluateAttemptInput {
  attemptId: string;
  sessionId: string;
  questionId: string;
  attemptNumber: number;
  transcript: string;
  durationSeconds?: number | null;
  detectedLanguage?: string | null;
  liveInsights?: LiveInsightsSummary | null;
}

export class PracticeApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly retryAfterSeconds?: number;

  constructor(
    code: string,
    message: string,
    status: number,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "PracticeApiError";
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

import type {
  AdaptiveRecommendation,
  DailyPracticePlan,
  LearningProfileConfidence,
  LearningTargetSkill,
  LiveInsightCoachingCategory,
  LiveInsightsCoachingEventItem,
  LiveInsightsFillerItem,
  LiveInsightsSummary,
  PersonalLearningPathData,
  PersonalSkillSummary,
  PersonalSpeakingProfile,
  ProgressCategoryBreakdownItem,
  ProgressDashboardData,
  ProgressDeliveryMetrics,
  ProgressDifficultyBreakdownItem,
  ProgressInsightFrequency,
  ProgressNextFocusItem,
  ProgressRecentActivityItem,
  ProgressSkillAverage,
  ProgressSkillKey,
  ProgressSummaryMetrics,
  ProgressTrendPoint,
} from "@/types/api";

export type {
  AdaptiveRecommendation,
  DailyPracticePlan,
  LearningProfileConfidence,
  LearningTargetSkill,
  LiveInsightCoachingCategory,
  LiveInsightsCoachingEventItem,
  LiveInsightsFillerItem,
  LiveInsightsSummary,
  PersonalLearningPathData,
  PersonalSkillSummary,
  PersonalSpeakingProfile,
  ProgressCategoryBreakdownItem,
  ProgressDashboardData,
  ProgressDeliveryMetrics,
  ProgressDifficultyBreakdownItem,
  ProgressInsightFrequency,
  ProgressNextFocusItem,
  ProgressRecentActivityItem,
  ProgressSkillAverage,
  ProgressSkillKey,
  ProgressSummaryMetrics,
  ProgressTrendPoint,
};

export interface PracticeService {
  readonly mode: "api" | "mock";
  getCategories(): PracticeCategory[];
  getCategoryById(id: string | null | undefined): PracticeCategory;
  getQuestionsByCategory(categoryId: PracticeCategoryId): PracticeQuestion[];
  getQuestionById(questionId: string | null | undefined): PracticeQuestion;
  getRecommendedQuestion(): PracticeQuestion;
  ensureGuestSession(): Promise<void>;
  fetchQuestions(
    categoryId?: PracticeCategoryId,
    languageMode?: LanguageMode,
    difficulty?: DifficultyLevel,
  ): Promise<PracticeQuestion[]>;
  startSession(input: StartSessionInput): Promise<StartSessionResult>;
  createAttempt(input: CreateAttemptInput): Promise<CreateAttemptResult>;
  transcribeAttempt(input: {
    attemptId: string;
    audio: RecordedAudioPayload;
    languageMode: LanguageMode;
  }): Promise<TranscriptionPreview>;
  evaluateAttempt(input: EvaluateAttemptInput): Promise<AnalysisResult>;
  submitRecordingAndEvaluate(input: SubmitRecordingInput): Promise<AnalysisResult>;
  getSessionDetail(
    sessionId: string,
    fallbackQuestionId?: string,
  ): Promise<AttemptComparisonData>;
  listSessions(limit?: number): Promise<PracticeSessionListItem[]>;
  getProfile(): Promise<UserProfile>;
  updateProfile(input: UpdateProfileInput): Promise<UserProfile>;
  getProgress(tzOffsetMinutes?: number): Promise<ProgressDashboardData>;
  getLearningPath(): Promise<PersonalLearningPathData>;
  completeSession(sessionId: string): Promise<void>;
  getAnalysisResult(input: SubmitAttemptInput): Promise<AnalysisResult>;
  getAttemptComparison(questionId: string): Promise<AttemptComparisonData>;
}

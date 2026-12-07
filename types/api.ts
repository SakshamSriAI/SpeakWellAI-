import type {
  EnglishProficiencyLevel,
  OnboardingFollowupQA,
  PracticeCategory,
  PracticeSessionStatus,
  PreferredLanguage,
  QuestionDifficulty,
} from "./database";

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  error: null;
}

export interface ApiErrorResponse {
  success: false;
  data: null;
  error: ApiErrorDetail;
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export type ComponentHealthStatus = "up" | "down";
export type DatabaseHealthStatus = "connected" | "disconnected";
export type EnvHealthStatus = "configured" | "incomplete";
export type IntegrationConfigStatus = "configured" | "not_configured";

export interface HealthData {
  status: "healthy";
  timestamp: string;
  checks: {
    application: {
      status: ComponentHealthStatus;
    };
    backend: {
      status: ComponentHealthStatus;
    };
    environment: {
      status: EnvHealthStatus;
      core: "configured" | "incomplete";
      optionalProviders: {
        speech: IntegrationConfigStatus;
        ai: IntegrationConfigStatus;
      };
    };
    database: {
      status: DatabaseHealthStatus;
    };
  };
}

export type SessionStatus = "guest" | "authenticated" | "unauthenticated";

export interface SessionUserSummary {
  id: string;
  isAnonymous: boolean;
  email: string | null;
  displayName?: string | null;
  authProvider: string;
  createdAt: string;
}

export interface SessionStatusData {
  authenticated: boolean;
  status: SessionStatus;
  isGuest: boolean;
  canUpgrade: boolean;
  user: SessionUserSummary | null;
}

export interface InitializeSessionData extends SessionStatusData {
  created: boolean;
}

export interface TranscriptionWord {
  word: string;
  start: number;
  end: number;
  confidence: number;
}

export interface NormalizedTranscription {
  transcript: string;
  requestedLanguageMode: "en-IN" | "hi-IN" | "hinglish";
  detectedLanguage: string | null;
  durationSeconds: number;
  confidence: number | null;
  isEmptySpeech: boolean;
  isLowConfidence: boolean;
  words: TranscriptionWord[];
}

export interface TranscriptionResultData {
  attemptId: string;
  transcription: NormalizedTranscription;
}

export interface SpeakingEvaluationData {
  id: string;
  attemptId: string;
  overall_score: number;
  confidence_score: number;
  clarity_score: number;
  grammar_score: number;
  fluency_score: number;
  vocabulary_score: number;
  feedback_summary: string;
  strengths: string[];
  suggestions: string[];
  improved_response: string;
  created_at: string;
}

export interface EvaluationResultData {
  attemptId: string;
  evaluation: SpeakingEvaluationData;
}

export interface PracticeQuestionItem {
  id: string;
  category: PracticeCategory;
  difficulty: QuestionDifficulty;
  question_text: string;
  language: PreferredLanguage;
}

export interface PracticeQuestionsData {
  questions: PracticeQuestionItem[];
  count: number;
}

export interface PracticeSessionSummary {
  id: string;
  category: PracticeCategory;
  difficulty?: QuestionDifficulty | null;
  status: PracticeSessionStatus;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePracticeSessionData {
  session: PracticeSessionSummary;
  language: PreferredLanguage;
  difficulty: QuestionDifficulty | null;
  suggestedQuestion: PracticeQuestionItem | null;
}

export interface PracticeSessionHistoryData {
  sessions: PracticeSessionSummary[];
  count: number;
}

export interface PracticeAttemptItem {
  id: string;
  session_id: string;
  question_id: string | null;
  prompt_text: string;
  transcript: string;
  transcript_language: string | null;
  attempt_number: number;
  duration_seconds: number | null;
  live_insights?: LiveInsightsSummary | null;
  created_at: string;
  evaluation: SpeakingEvaluationData | null;
}

export interface CreatePracticeAttemptData {
  attempt: PracticeAttemptItem;
}

export interface PracticeSessionDetailData {
  session: PracticeSessionSummary;
  attempts: PracticeAttemptItem[];
}

export interface CompletePracticeSessionData {
  session: PracticeSessionSummary;
}

export interface UserProfileData {
  id: string;
  email: string | null;
  isAnonymous: boolean;
  displayName: string | null;
  preferredLanguage: PreferredLanguage;
  preferredDifficulty: QuestionDifficulty;
  preferredCategory: PracticeCategory | null;
  englishProficiencyLevel: EnglishProficiencyLevel | null;
  speakingGoals: string[];
  onboardingCompleted: boolean;
  profession: string | null;
  customProfession: string | null;
  onboardingFollowupQa: OnboardingFollowupQA[];
  communicationChallenges: string[];
  personalizedSummary: string | null;
  tutorialCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProgressSkillKey =
  | "confidence"
  | "clarity"
  | "grammar"
  | "fluency"
  | "vocabulary";

export interface ProgressSummaryMetrics {
  totalCompletedSessions: number;
  totalPracticeSeconds: number | null;
  averageOverallScore: number | null;
  distinctPracticeDays: number;
  currentStreakDays: number;
  bestStreakDays: number;
}

export interface ProgressTrendPoint {
  sessionId: string;
  completedAt: string;
  localDate: string;
  overallScore: number;
  category: PracticeCategory;
  difficulty: QuestionDifficulty | null;
  attemptCount: number;
}

export interface ProgressSkillAverage {
  key: ProgressSkillKey;
  label: string;
  averageScore: number | null;
  evaluationCount: number;
}

export interface ProgressInsightFrequency {
  text: string;
  count: number;
}

export interface ProgressCategoryBreakdownItem {
  category: PracticeCategory;
  sessionCount: number;
  averageOverallScore: number;
}

export interface ProgressDifficultyBreakdownItem {
  difficulty: QuestionDifficulty;
  sessionCount: number;
  averageOverallScore: number;
}

export interface ProgressRecentActivityItem {
  sessionId: string;
  category: PracticeCategory;
  difficulty: QuestionDifficulty | null;
  status: PracticeSessionStatus;
  startedAt: string;
  completedAt: string | null;
  attemptCount: number;
  overallScore: number | null;
}

export interface ProgressNextFocusItem {
  title: string;
  description: string;
  recommendedCategory: PracticeCategory;
  ctaLabel: string;
}

export interface ProgressDeliveryMetrics {
  trackedAttemptCount: number;
  averageWpm: number | null;
  averageFillerCount: number | null;
  averageLongPauseCount: number | null;
  naturalPaceSharePct: number | null;
}

export interface ProgressDashboardData {
  summary: ProgressSummaryMetrics;
  scoreTrend: ProgressTrendPoint[];
  skillAverages: ProgressSkillAverage[];
  topStrengths: ProgressInsightFrequency[];
  topImprovementAreas: ProgressInsightFrequency[];
  lowestSkill: {
    key: ProgressSkillKey;
    label: string;
    averageScore: number;
  } | null;
  categoryBreakdown: ProgressCategoryBreakdownItem[];
  difficultyBreakdown: ProgressDifficultyBreakdownItem[];
  recentActivity: ProgressRecentActivityItem[];
  nextFocus: ProgressNextFocusItem[];
  untaggedDifficultySessionCount: number;
  deliveryMetrics?: ProgressDeliveryMetrics | null;
}

export type LiveInsightCoachingCategory =
  | "speaking_pace"
  | "filler_words"
  | "long_pauses"
  | "sentence_flow"
  | "positive_reinforcement";

export interface LiveInsightsFillerItem {
  word: string;
  count: number;
}

export interface LiveInsightsCoachingEventItem {
  category: LiveInsightCoachingCategory;
  title: string;
  message: string;
  tone: "supportive" | "positive";
  triggerReason: string;
  timestampMs: number;
}

export interface LiveInsightsSummary {
  schemaVersion: 1;
  estimatedWpm: number | null;
  isWpmEstimate: boolean;
  pace: "Slow" | "Natural" | "Fast" | null;
  fillerCount: number | null;
  fillerBreakdown: LiveInsightsFillerItem[];
  shortPauseCount: number | null;
  longPauseCount: number | null;
  wordCount: number;
  durationSeconds: number | null;
  coachingHintCount: number;
  coachingCategories: LiveInsightCoachingCategory[];
  coachingEvents: LiveInsightsCoachingEventItem[];
  availability: "full" | "partial" | "unavailable";
}

export interface DeepgramStreamingConfig {
  websocketUrl: string;
  model: "nova-3";
  language: string;
  languageHints?: string[];
  interimResults: true;
  smartFormat: true;
  punctuate: true;
  endpointingMs: number;
}

export interface StreamingTokenData {
  accessToken: string;
  expiresInSeconds: number;
  expiresAt: string;
  streaming: DeepgramStreamingConfig;
}

export type LearningProfileConfidence =
  | "insufficient"
  | "emerging"
  | "established";

export type LearningTargetSkill =
  | "fluency"
  | "pacing"
  | "clarity"
  | "grammar"
  | "vocabulary"
  | "confidence"
  | "general";

export interface PersonalSkillSummary {
  key: ProgressSkillKey;
  label: string;
  averageScore: number | null;
  recentDelta: number | null;
}

export interface PersonalSpeakingProfile {
  evidenceCount: number;
  completedSessionCount: number;
  liveInsightsAttemptCount: number;
  confidenceLevel: LearningProfileConfidence;
  strongestSkill: {
    key: ProgressSkillKey;
    label: string;
    averageScore: number;
  } | null;
  primaryFocusSkill: {
    key: ProgressSkillKey;
    label: string;
    averageScore: number;
  } | null;
  strengths: string[];
  improvementAreas: string[];
  pacePattern: {
    status: "insufficient_data" | "steady" | "often_fast" | "often_slow";
    averageWpm: number | null;
    naturalSharePct: number | null;
  };
  fillerPattern: {
    status: "insufficient_data" | "low" | "moderate" | "elevated";
    averageFillers: number | null;
    topFillers: string[];
  };
  pausePattern: {
    status: "insufficient_data" | "balanced" | "frequent_long_pauses";
    averageLongPauses: number | null;
  };
  skillTrends: PersonalSkillSummary[];
  recentImprovementSummary: string | null;
  consistencyDays: number;
  lastUpdatedAt: string;
}

export interface AdaptiveRecommendation {
  id: string;
  title: string;
  explanation: string;
  targetSkill: LearningTargetSkill;
  whyRecommended: string;
  suggestedDifficulty: QuestionDifficulty;
  estimatedMinutes: number;
  recommendedCategory: PracticeCategory;
  preferredLanguage: PreferredLanguage;
  evidence: string[];
  actionLabel: string;
  recommendedQuestion: PracticeQuestionItem | null;
}

export interface DailyPracticePlan {
  title: string;
  exerciseDescription: string;
  targetSkill: string;
  estimatedMinutes: number;
  recommendedCategory: PracticeCategory;
  suggestedDifficulty: QuestionDifficulty;
  preferredLanguage: PreferredLanguage;
  recommendedQuestion: PracticeQuestionItem | null;
  ctaLabel: string;
  adaptedFromEvidenceCount: number;
}

export interface PersonalLearningPathData {
  profile: PersonalSpeakingProfile;
  recommendations: AdaptiveRecommendation[];
  dailyPlan: DailyPracticePlan;
}

export type SemanticCoachingCategory =
  | "answer_structure"
  | "relevance"
  | "specificity"
  | "examples"
  | "explanation"
  | "clarity"
  | "completeness"
  | "repetition"
  | "vocabulary_in_context";

export type SemanticSuggestionStatus =
  | "active"
  | "addressed"
  | "superseded"
  | "dismissed";

export interface SemanticCoachingPayload {
  category: SemanticCoachingCategory;
  topicKey: string;
  title: string;
  message: string;
  reason: string;
  evidence: string;
  priority: "low" | "medium" | "high";
  confidence: number;
}

export interface SemanticCoachingApiData {
  shouldSuggest: boolean;
  suggestion: SemanticCoachingPayload | null;
  addressedPreviousTopicKeys: string[];
}

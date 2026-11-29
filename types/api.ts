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

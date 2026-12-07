export const PRACTICE_CATEGORIES = [
  "technical_interview",
  "hr_interview",
  "college_viva",
  "presentation",
  "workplace_communication",
  "everyday_conversation",
] as const;

export type PracticeCategory = (typeof PRACTICE_CATEGORIES)[number];

export const PRACTICE_SESSION_STATUSES = [
  "in_progress",
  "completed",
  "abandoned",
] as const;

export type PracticeSessionStatus = (typeof PRACTICE_SESSION_STATUSES)[number];

export const PREFERRED_LANGUAGES = ["en-IN", "hi-IN", "hinglish"] as const;

export type PreferredLanguage = (typeof PREFERRED_LANGUAGES)[number];

export const ENGLISH_PROFICIENCY_LEVELS = [
  "beginner",
  "intermediate",
  "upper_intermediate",
  "advanced",
] as const;

export type EnglishProficiencyLevel = (typeof ENGLISH_PROFICIENCY_LEVELS)[number];

export const QUESTION_DIFFICULTIES = [
  "beginner",
  "intermediate",
  "advanced",
] as const;

export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export type OnboardingFollowupQA = {
  id: string;
  question: string;
  inputType: "chips" | "text";
  options?: string[];
  answer: string;
};

export type ProfileRow = {
  id: string;
  display_name: string | null;
  preferred_language: PreferredLanguage;
  preferred_difficulty?: QuestionDifficulty;
  preferred_category?: PracticeCategory | null;
  english_proficiency_level: EnglishProficiencyLevel | null;
  speaking_goals?: string[];
  onboarding_completed?: boolean;
  profession?: string | null;
  custom_profession?: string | null;
  onboarding_followup_qa?: OnboardingFollowupQA[];
  communication_challenges?: string[];
  personalized_summary?: string | null;
  tutorial_completed?: boolean;
  created_at: string;
  updated_at: string;
};

export type ProfileInsert = {
  id: string;
  display_name?: string | null;
  preferred_language?: PreferredLanguage;
  preferred_difficulty?: QuestionDifficulty;
  preferred_category?: PracticeCategory | null;
  english_proficiency_level?: EnglishProficiencyLevel | null;
  speaking_goals?: string[];
  onboarding_completed?: boolean;
  profession?: string | null;
  custom_profession?: string | null;
  onboarding_followup_qa?: OnboardingFollowupQA[];
  communication_challenges?: string[];
  personalized_summary?: string | null;
  tutorial_completed?: boolean;
  created_at?: string;
  updated_at?: string;
};

export type ProfileUpdate = {
  display_name?: string | null;
  preferred_language?: PreferredLanguage;
  preferred_difficulty?: QuestionDifficulty;
  preferred_category?: PracticeCategory | null;
  english_proficiency_level?: EnglishProficiencyLevel | null;
  speaking_goals?: string[];
  onboarding_completed?: boolean;
  profession?: string | null;
  custom_profession?: string | null;
  onboarding_followup_qa?: OnboardingFollowupQA[];
  communication_challenges?: string[];
  personalized_summary?: string | null;
  tutorial_completed?: boolean;
};

export type PracticeQuestionRow = {
  id: string;
  category: PracticeCategory;
  difficulty: QuestionDifficulty;
  question_text: string;
  language: PreferredLanguage;
  is_active: boolean;
  created_at: string;
};

export type PracticeQuestionInsert = {
  id?: string;
  category: PracticeCategory;
  difficulty?: QuestionDifficulty;
  question_text: string;
  language?: PreferredLanguage;
  is_active?: boolean;
  created_at?: string;
};

export type PracticeQuestionUpdate = {
  category?: PracticeCategory;
  difficulty?: QuestionDifficulty;
  question_text?: string;
  language?: PreferredLanguage;
  is_active?: boolean;
};

export type PracticeSessionRow = {
  id: string;
  user_id: string;
  category: PracticeCategory;
  difficulty?: QuestionDifficulty | null;
  status: PracticeSessionStatus;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type PracticeSessionInsert = {
  id?: string;
  user_id: string;
  category: PracticeCategory;
  difficulty?: QuestionDifficulty | null;
  status?: PracticeSessionStatus;
  started_at?: string;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type PracticeSessionUpdate = {
  difficulty?: QuestionDifficulty | null;
  status?: PracticeSessionStatus;
  completed_at?: string | null;
};

export type PracticeAttemptRow = {
  id: string;
  session_id: string;
  user_id: string;
  question_id: string | null;
  prompt_text: string;
  transcript: string;
  transcript_language: string | null;
  attempt_number: number;
  duration_seconds: number | null;
  live_insights: Record<string, unknown> | null;
  created_at: string;
};

export type PracticeAttemptInsert = {
  id?: string;
  session_id: string;
  user_id: string;
  question_id?: string | null;
  prompt_text: string;
  transcript?: string;
  transcript_language?: string | null;
  attempt_number: number;
  duration_seconds?: number | null;
  live_insights?: Record<string, unknown> | null;
  created_at?: string;
};

export type PracticeAttemptUpdate = {
  transcript?: string;
  transcript_language?: string | null;
  duration_seconds?: number | null;
  live_insights?: Record<string, unknown> | null;
};

export type SpeakingEvaluationRow = {
  id: string;
  attempt_id: string;
  user_id: string;
  overall_score: number | null;
  confidence_score: number | null;
  clarity_score: number | null;
  grammar_score: number | null;
  fluency_score: number | null;
  vocabulary_score: number | null;
  feedback_summary: string | null;
  strengths: string[];
  improvement_suggestions: string[];
  improved_example_response: string | null;
  created_at: string;
};

export type SpeakingEvaluationInsert = {
  id?: string;
  attempt_id: string;
  user_id: string;
  overall_score?: number | null;
  confidence_score?: number | null;
  clarity_score?: number | null;
  grammar_score?: number | null;
  fluency_score?: number | null;
  vocabulary_score?: number | null;
  feedback_summary?: string | null;
  strengths?: string[];
  improvement_suggestions?: string[];
  improved_example_response?: string | null;
  created_at?: string;
};

export type SpeakingEvaluationUpdate = {
  overall_score?: number | null;
  confidence_score?: number | null;
  clarity_score?: number | null;
  grammar_score?: number | null;
  fluency_score?: number | null;
  vocabulary_score?: number | null;
  feedback_summary?: string | null;
  strengths?: string[];
  improvement_suggestions?: string[];
  improved_example_response?: string | null;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [];
      };
      practice_questions: {
        Row: PracticeQuestionRow;
        Insert: PracticeQuestionInsert;
        Update: PracticeQuestionUpdate;
        Relationships: [];
      };
      practice_sessions: {
        Row: PracticeSessionRow;
        Insert: PracticeSessionInsert;
        Update: PracticeSessionUpdate;
        Relationships: [
          {
            foreignKeyName: "practice_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      practice_attempts: {
        Row: PracticeAttemptRow;
        Insert: PracticeAttemptInsert;
        Update: PracticeAttemptUpdate;
        Relationships: [
          {
            foreignKeyName: "practice_attempts_session_user_fk";
            columns: ["session_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "practice_sessions";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "practice_attempts_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "practice_questions";
            referencedColumns: ["id"];
          },
        ];
      };
      speaking_evaluations: {
        Row: SpeakingEvaluationRow;
        Insert: SpeakingEvaluationInsert;
        Update: SpeakingEvaluationUpdate;
        Relationships: [
          {
            foreignKeyName: "speaking_evaluations_attempt_user_fk";
            columns: ["attempt_id", "user_id"];
            isOneToOne: true;
            referencedRelation: "practice_attempts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

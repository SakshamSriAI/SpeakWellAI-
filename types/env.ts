export interface PublicSupabaseEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface AdminSupabaseEnv {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
}

export type RequiredPhase1EnvVar =
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  | "SUPABASE_SERVICE_ROLE_KEY";

export type OptionalFutureEnvVar = "DEEPGRAM_API_KEY" | "GEMINI_API_KEY";

export interface EnvInspectionResult {
  isValidForPhase1: boolean;
  missingRequired: RequiredPhase1EnvVar[];
  invalidRequired: RequiredPhase1EnvVar[];
  integrations: {
    deepgramConfigured: boolean;
    geminiConfigured: boolean;
  };
}

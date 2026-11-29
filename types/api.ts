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

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  ConfigurationError,
  ERROR_CODES,
  ExternalServiceError,
} from "@/lib/utils/errors";
import { logger } from "@/lib/utils/logger";
import { inspectEnvConfig } from "@/lib/validations/env";
import type { EnvInspectionResult, HealthData } from "@/types";
import type { Database } from "@/types/database";

const HEALTH_CHECK_TIMEOUT_MS = 5000;

let inFlightDefaultHealthCheck: Promise<HealthData> | null = null;

export interface HealthServiceDependencies {
  inspectEnv?: () => EnvInspectionResult;
  createAdminClient?: () => SupabaseClient<Database>;
  timeoutMs?: number;
}

async function withTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new ExternalServiceError(ERROR_CODES.DATABASE_UNAVAILABLE, timeoutMessage, 503),
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([operation, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

async function executeHealthCheck(
  deps?: HealthServiceDependencies,
): Promise<HealthData> {
  const inspectEnv = deps?.inspectEnv ?? inspectEnvConfig;
  const createAdmin = deps?.createAdminClient ?? createAdminSupabaseClient;
  const timeoutMs = deps?.timeoutMs ?? HEALTH_CHECK_TIMEOUT_MS;

  const envStatus = inspectEnv();
  if (!envStatus.isValidForPhase1) {
    logger.warn("Health check failed due to incomplete or invalid environment configuration", {
      missingRequired: envStatus.missingRequired,
      invalidRequired: envStatus.invalidRequired,
    });

    throw new ConfigurationError(
      "Server configuration is incomplete or invalid.",
      {
        internalDetails: {
          missingRequired: envStatus.missingRequired,
          invalidRequired: envStatus.invalidRequired,
        },
      },
    );
  }

  const startedAt = Date.now();
  const adminClient = createAdmin();

  let dbCheckResult: Awaited<ReturnType<SupabaseClient["auth"]["admin"]["listUsers"]>>;
  try {
    dbCheckResult = await withTimeout(
      adminClient.auth.admin.listUsers({ page: 1, perPage: 1 }),
      timeoutMs,
      "Supabase connectivity check timed out.",
    );
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    logger.error("Supabase connectivity check threw an error", {
      latencyMs,
      error,
    });

    if (error instanceof ExternalServiceError) {
      throw error;
    }

    throw new ExternalServiceError(
      ERROR_CODES.DATABASE_UNAVAILABLE,
      "Unable to establish a connection to the database.",
      503,
      { cause: error },
    );
  }

  const latencyMs = Date.now() - startedAt;

  if (dbCheckResult.error) {
    logger.error("Supabase connectivity check returned an error", {
      latencyMs,
      error: dbCheckResult.error,
    });

    throw new ExternalServiceError(
      ERROR_CODES.DATABASE_UNAVAILABLE,
      "Unable to verify database connectivity.",
      503,
      { cause: dbCheckResult.error },
    );
  }

  return {
    status: "healthy",
    timestamp: new Date().toISOString(),
    checks: {
      application: {
        status: "up",
      },
      backend: {
        status: "up",
      },
      environment: {
        status: "configured",
        core: "configured",
        optionalProviders: {
          speech: envStatus.integrations.deepgramConfigured
            ? "configured"
            : "not_configured",
          ai: envStatus.integrations.geminiConfigured
            ? "configured"
            : "not_configured",
        },
      },
      database: {
        status: "connected",
      },
    },
  };
}

/**
 * Checks application, environment, and live Supabase database connectivity
 * without requiring custom domain tables or exposing sensitive infrastructure details.
 * Coalesces concurrent default checks to avoid Admin API amplification.
 */
export async function checkHealth(
  deps?: HealthServiceDependencies,
): Promise<HealthData> {
  if (deps !== undefined) {
    return executeHealthCheck(deps);
  }

  if (inFlightDefaultHealthCheck) {
    return inFlightDefaultHealthCheck;
  }

  inFlightDefaultHealthCheck = executeHealthCheck().finally(() => {
    inFlightDefaultHealthCheck = null;
  });

  return inFlightDefaultHealthCheck;
}

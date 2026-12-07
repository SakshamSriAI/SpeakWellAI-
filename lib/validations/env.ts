import "server-only";

import { z } from "zod";
import { AppError, ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import type {
  AdminSupabaseEnv,
  EnvInspectionResult,
  RequiredPhase1EnvVar,
} from "@/types";
import {
  getPublicSupabaseEnv,
  hasPublicSupabaseEnv,
  nonEmptySecretSchema,
  publicSupabaseAnonKeySchema,
  publicSupabaseEnvSchema,
  supabaseUrlSchema,
} from "./env.public";

export { getPublicSupabaseEnv, hasPublicSupabaseEnv, publicSupabaseEnvSchema };

export const adminSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  SUPABASE_SERVICE_ROLE_KEY: nonEmptySecretSchema,
});

export const phase1RequiredEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: publicSupabaseAnonKeySchema,
  SUPABASE_SERVICE_ROLE_KEY: nonEmptySecretSchema,
});

function assertServerRuntime(): void {
  if (typeof window !== "undefined") {
    throw new AppError(
      ERROR_CODES.FORBIDDEN_CLIENT_USAGE,
      "Server-only environment configuration cannot be accessed in the browser.",
      500,
    );
  }
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim().length === 0;
}

export function getAdminSupabaseEnv(): AdminSupabaseEnv {
  assertServerRuntime();

  const parsed = adminSupabaseEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    const failedKeys = Array.from(
      new Set(
        parsed.error.issues
          .map((issue) => issue.path[0])
          .filter((key): key is string => typeof key === "string"),
      ),
    );

    throw new ConfigurationError(
      `Missing or invalid server Supabase configuration (${failedKeys.join(", ")}). Verify NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.`,
      {
        internalDetails: {
          failedKeys,
        },
      },
    );
  }

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (anonKey && parsed.data.SUPABASE_SERVICE_ROLE_KEY === anonKey) {
    throw new ConfigurationError(
      "SUPABASE_SERVICE_ROLE_KEY must be distinct from NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      {
        internalDetails: {
          failedKeys: ["SUPABASE_SERVICE_ROLE_KEY"],
        },
      },
    );
  }

  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseServiceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

const providerApiKeySchema = nonEmptySecretSchema
  .min(8, "Provider API key appears too short.")
  .refine(
    (value) => !/\s/.test(value),
    "Provider API key must not contain whitespace.",
  )
  .refine(
    (value) =>
      !/^(your[-_]|replace[-_]|changeme|example|test[-_]?placeholder|xxx)/i.test(
        value,
      ),
    "Provider API key cannot be a placeholder value.",
  );

export function getDeepgramEnv(): { deepgramApiKey: string } {
  assertServerRuntime();

  const parsed = providerApiKeySchema.safeParse(process.env.DEEPGRAM_API_KEY);
  if (!parsed.success) {
    throw new ConfigurationError(
      "Speech-to-text configuration is incomplete or invalid. Verify DEEPGRAM_API_KEY in your environment.",
      {
        internalDetails: {
          failedKeys: ["DEEPGRAM_API_KEY"],
        },
      },
    );
  }

  return {
    deepgramApiKey: parsed.data,
  };
}

export function getGeminiEnv(): { geminiApiKey: string } {
  assertServerRuntime();

  const parsed = providerApiKeySchema.safeParse(process.env.GEMINI_API_KEY);
  if (!parsed.success) {
    throw new ConfigurationError(
      "AI evaluation configuration is incomplete or invalid. Verify GEMINI_API_KEY in your environment.",
      {
        internalDetails: {
          failedKeys: ["GEMINI_API_KEY"],
        },
      },
    );
  }

  return {
    geminiApiKey: parsed.data,
  };
}

/**
 * Inspects required Phase 1 and upcoming provider environment variables
 * without ever exposing secret values.
 */
export function inspectEnvConfig(): EnvInspectionResult {
  assertServerRuntime();

  const missingRequired: RequiredPhase1EnvVar[] = [];
  const invalidRequired: RequiredPhase1EnvVar[] = [];

  const requiredChecks: Array<{
    key: RequiredPhase1EnvVar;
    schema: z.ZodType<string>;
    value: string | undefined;
  }> = [
    {
      key: "NEXT_PUBLIC_SUPABASE_URL",
      schema: supabaseUrlSchema,
      value: process.env.NEXT_PUBLIC_SUPABASE_URL,
    },
    {
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      schema: publicSupabaseAnonKeySchema,
      value: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    },
    {
      key: "SUPABASE_SERVICE_ROLE_KEY",
      schema: nonEmptySecretSchema,
      value: process.env.SUPABASE_SERVICE_ROLE_KEY,
    },
  ];

  for (const check of requiredChecks) {
    if (isBlank(check.value)) {
      missingRequired.push(check.key);
    } else if (!check.schema.safeParse(check.value).success) {
      invalidRequired.push(check.key);
    }
  }

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    anonKey &&
    serviceKey &&
    anonKey === serviceKey &&
    !invalidRequired.includes("SUPABASE_SERVICE_ROLE_KEY")
  ) {
    invalidRequired.push("SUPABASE_SERVICE_ROLE_KEY");
  }

  return {
    isValidForPhase1: missingRequired.length === 0 && invalidRequired.length === 0,
    missingRequired,
    invalidRequired,
    integrations: {
      deepgramConfigured: providerApiKeySchema.safeParse(
        process.env.DEEPGRAM_API_KEY,
      ).success,
      geminiConfigured: providerApiKeySchema.safeParse(
        process.env.GEMINI_API_KEY,
      ).success,
    },
  };
}

export function validatePhase1ServerEnv(): {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
} {
  assertServerRuntime();

  const inspection = inspectEnvConfig();
  if (!inspection.isValidForPhase1) {
    const parts: string[] = [];
    if (inspection.missingRequired.length > 0) {
      parts.push(`missing: ${inspection.missingRequired.join(", ")}`);
    }
    if (inspection.invalidRequired.length > 0) {
      parts.push(`invalid: ${inspection.invalidRequired.join(", ")}`);
    }

    throw new ConfigurationError(
      `Invalid server environment configuration (${parts.join("; ")}). Check .env.local against .env.example.`,
      {
        internalDetails: {
          missingRequired: inspection.missingRequired,
          invalidRequired: inspection.invalidRequired,
        },
      },
    );
  }

  const publicEnv = getPublicSupabaseEnv();
  const adminEnv = getAdminSupabaseEnv();

  return {
    supabaseUrl: publicEnv.supabaseUrl,
    supabaseAnonKey: publicEnv.supabaseAnonKey,
    supabaseServiceRoleKey: adminEnv.supabaseServiceRoleKey,
  };
}

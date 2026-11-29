import { z } from "zod";
import { ConfigurationError } from "@/lib/utils/errors";
import type { PublicSupabaseEnv } from "@/types";

export const supabaseUrlSchema = z
  .string()
  .trim()
  .min(1, "NEXT_PUBLIC_SUPABASE_URL is required.")
  .pipe(
    z.url({
      protocol: /^https?$/,
      error: "NEXT_PUBLIC_SUPABASE_URL must be a valid http(s) URL.",
    }),
  )
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.pathname === "/" && parsed.search === "" && parsed.hash === "";
    } catch {
      return false;
    }
  }, "NEXT_PUBLIC_SUPABASE_URL must be the base project URL without a path (for example, https://<project-ref>.supabase.co).");

export const nonEmptySecretSchema = z
  .string()
  .trim()
  .min(1, "Value must be a non-empty string.");

function decodeJwtRole(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const jsonString =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(jsonString) as { role?: unknown };
    return typeof parsed.role === "string" ? parsed.role : null;
  } catch {
    return null;
  }
}

export function isPrivilegedSupabaseKey(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("sb_secret_")) {
    return true;
  }
  const role = decodeJwtRole(trimmed);
  return role === "service_role" || role === "supabase_admin";
}

export const publicSupabaseAnonKeySchema = nonEmptySecretSchema.refine(
  (value) => !isPrivilegedSupabaseKey(value),
  "NEXT_PUBLIC_SUPABASE_ANON_KEY must not contain a privileged service-role or secret key.",
);

export const publicSupabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: publicSupabaseAnonKeySchema,
});

/**
 * Reads public Supabase environment variables via static property access
 * so Next.js can inline NEXT_PUBLIC_* values in browser bundles safely.
 */
function readRawPublicSupabaseEnv() {
  return {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

export function hasPublicSupabaseEnv(): boolean {
  return publicSupabaseEnvSchema.safeParse(readRawPublicSupabaseEnv()).success;
}

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const raw = readRawPublicSupabaseEnv();
  const parsed = publicSupabaseEnvSchema.safeParse(raw);

  if (!parsed.success) {
    const failedKeys = Array.from(
      new Set(
        parsed.error.issues
          .map((issue) => issue.path[0])
          .filter((key): key is string => typeof key === "string"),
      ),
    );

    throw new ConfigurationError(
      `Missing or invalid public Supabase configuration (${failedKeys.join(", ")}). Verify NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY against .env.example.`,
      {
        internalDetails: {
          failedKeys,
        },
      },
    );
  }

  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  };
}

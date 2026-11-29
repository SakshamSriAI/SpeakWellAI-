import { z } from "zod";

export const loginBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Please enter your email address.")
      .email("Please enter a valid email address.")
      .max(254, "Email address is too long."),
    password: z
      .string()
      .min(1, "Please enter your password.")
      .max(128, "Password is too long."),
  })
  .strict();

export const signupBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .max(80, "Name cannot exceed 80 characters.")
      .optional(),
    email: z
      .string()
      .trim()
      .min(1, "Please enter your email address.")
      .email("Please enter a valid email address.")
      .max(254, "Email address is too long."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128, "Password cannot exceed 128 characters."),
  })
  .strict();

/**
 * Prevents open redirects by allowing only internal relative paths.
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = "/practice",
): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  return trimmed;
}

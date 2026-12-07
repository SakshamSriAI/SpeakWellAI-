"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { resetSessionClientCache } from "@/lib/practice/api-practice-service";
import { practiceService } from "@/lib/practice/practice-service";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { sanitizeRedirectPath } from "@/lib/validations/auth";
import type { ApiResponse } from "@/types/api";
import { invalidateSessionStatusCache } from "./session-status-cache";

interface AuthFormProps {
  mode: "login" | "signup";
  redirectTo?: string | null;
  oauthError?: string | null;
}

const googleAuthEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

export function AuthForm({ mode, redirectTo, oauthError }: AuthFormProps) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const safeNext = sanitizeRedirectPath(redirectTo, "/progress");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    oauthError ? "Google sign-in could not be completed. Please try again." : null,
  );
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }
    if (password.length < (isSignup ? 8 : 1)) {
      setErrorMessage(
        isSignup
          ? "Password must be at least 8 characters long."
          : "Please enter your password.",
      );
      return;
    }
    if (isSignup && password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter them.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";
      const localPreferences: Record<string, string> = {};
      if (isSignup) {
        try {
          const lang = sessionStorage.getItem("speakwell-selected-language");
          if (lang === "en-IN" || lang === "hi-IN" || lang === "hinglish") {
            localPreferences.preferred_language = lang;
          }
          const diff = sessionStorage.getItem("speakwell-selected-difficulty");
          if (
            diff === "beginner" ||
            diff === "intermediate" ||
            diff === "advanced"
          ) {
            localPreferences.preferred_difficulty = diff;
          }
          const cat = sessionStorage.getItem("speakwell-selected-category");
          if (cat) {
            const matched = practiceService
              .getCategories()
              .find((c) => c.id === cat);
            if (matched) {
              localPreferences.preferred_category = matched.backendCategory;
            }
          }
        } catch {
          // Ignore storage errors
        }
      }

      const payload = isSignup
        ? {
            ...(name.trim() ? { name: name.trim() } : {}),
            email: trimmedEmail,
            password,
            ...(Object.keys(localPreferences).length > 0
              ? { preferences: localPreferences }
              : {}),
          }
        : { email: trimmedEmail, password };

      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as ApiResponse<{
        requiresEmailConfirmation?: boolean;
        upgradedFromGuest?: boolean;
      }>;

      if (!res.ok || !json.success) {
        setErrorMessage(
          !json.success
            ? json.error.message
            : "Authentication failed. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      resetSessionClientCache();
      invalidateSessionStatusCache();

      if (isSignup && json.data.requiresEmailConfirmation) {
        setConfirmationMessage(
          json.data.upgradedFromGuest
            ? "Check your inbox to confirm your email. Your guest practice history will remain linked to your account."
            : "Account created! Please check your inbox to confirm your email before logging in.",
        );
        setSubmitting(false);
        return;
      }

      router.push(isSignup ? "/onboarding" : safeNext);
      router.refresh();
    } catch {
      setErrorMessage(
        "Unable to reach the server right now. Please check your connection and try again.",
      );
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (googleLoading || !googleAuthEnabled) return;
    setGoogleLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        safeNext,
      )}`;

      const { data: userData } = await supabase.auth.getUser();
      if (userData.user?.is_anonymous) {
        const { error } = await supabase.auth.linkIdentity({
          provider: "google",
          options: { redirectTo: callbackUrl },
        });
        if (error) throw error;
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) throw error;
    } catch {
      setErrorMessage("Google sign-in is currently unavailable. Please use email and password.");
      setGoogleLoading(false);
    }
  };

  if (confirmationMessage) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-deep-green/35 bg-surface-elevated p-7 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
        <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
          CONFIRM YOUR EMAIL
        </span>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
          Almost there
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          {confirmationMessage}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/login?next=%2Fonboarding"
            className="inline-flex items-center justify-center rounded-full bg-deep-green px-5 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720]"
          >
            Go to Login
          </Link>
          <Link
            href="/practice"
            className="inline-flex items-center justify-center rounded-full border border-border-paper bg-bg px-5 py-3 text-sm font-medium text-ink"
          >
            Continue as Guest in Practice Studio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border-paper bg-surface-elevated p-7 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
      <div className="inline-flex items-center gap-2">
        <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
        <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
          {isSignup ? "SAVE YOUR JOURNAL" : "WELCOME BACK"}
        </span>
      </div>

      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {isSignup ? "Create your account" : "Welcome back"}
      </h1>

      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        {isSignup
          ? "Save your progress and keep improving."
          : "Continue your speaking journey."}
      </p>

      {errorMessage && (
        <div
          className="mt-5 rounded-xl border border-terracotta/45 bg-terracotta/10 p-3.5 text-sm text-ink"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
        {isSignup && (
          <div>
            <label
              htmlFor="auth-name"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Name (optional)
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="auth-password"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="font-mono text-[11px] text-olive hover:text-ink cursor-pointer"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <input
            id="auth-password"
            type={showPassword ? "text" : "password"}
            autoComplete={isSignup ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isSignup ? "At least 8 characters" : "Enter your password"}
            className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
          />
          {!isSignup && (
            <div className="mt-1.5 flex justify-end">
              <Link
                href="/forgot-password"
                className="font-mono text-[11px] text-olive underline-offset-4 hover:text-ink hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          )}
        </div>

        {isSignup && (
          <div>
            <label
              htmlFor="auth-confirm-password"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Confirm Password
            </label>
            <input
              id="auth-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          {submitting
            ? isSignup
              ? "Creating account..."
              : "Logging in..."
            : isSignup
              ? "Sign Up"
              : "Log In"}
        </button>
      </form>

      {googleAuthEnabled && (
        <div className="mt-4">
          <div className="relative my-4 flex items-center justify-center">
            <span className="h-px w-full bg-border-paper" aria-hidden="true" />
            <span className="bg-surface-elevated px-3 font-mono text-[10px] text-ink-secondary uppercase">
              or
            </span>
            <span className="h-px w-full bg-border-paper" aria-hidden="true" />
          </div>
          <button
            type="button"
            disabled={googleLoading}
            onClick={() => void handleGoogleSignIn()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface disabled:opacity-60 cursor-pointer"
          >
            <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 border-t border-border-paper/80 pt-5 text-center text-xs text-ink-secondary">
        <p>
          {isSignup ? "Already have an account? " : "New to SpeakWellAI? "}
          <Link
            href={`${isSignup ? "/login" : "/signup"}?next=${encodeURIComponent(safeNext)}`}
            className="font-medium text-deep-green underline-offset-4 hover:underline"
          >
            {isSignup ? "Log in" : "Create an account"}
          </Link>
        </p>

        <Link
          href="/practice"
          className="inline-flex items-center justify-center rounded-full border border-border-paper bg-bg px-4 py-2 font-mono text-[11px] text-ink-secondary transition-colors hover:border-olive hover:text-ink"
        >
          Continue as Guest →
        </Link>
      </div>
    </div>
  );
}

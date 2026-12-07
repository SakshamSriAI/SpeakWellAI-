"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { ApiResponse } from "@/types/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const json = (await res.json()) as ApiResponse<{ sent: boolean }>;
      if (!res.ok || !json.success) {
        setErrorMessage(
          !json.success
            ? json.error.message
            : "Unable to send reset link right now. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMessage(
        "Unable to reach the server right now. Please check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-deep-green/35 bg-surface-elevated p-7 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
        <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
          CHECK YOUR INBOX
        </span>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
          Reset link sent
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          If an account exists for <span className="font-medium text-ink">{email.trim()}</span>,
          you&apos;ll receive a password reset link shortly.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-deep-green px-5 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720]"
          >
            Back to Log in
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
          PASSWORD RECOVERY
        </span>
      </div>

      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        Reset your password
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        Enter the email address linked to your SpeakWellAI account and we&apos;ll send a reset link.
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
        <div>
          <label
            htmlFor="forgot-email"
            className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
          >
            Email
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
        >
          {submitting ? "Sending reset link..." : "Send Reset Link"}
        </button>
      </form>

      <div className="mt-6 border-t border-border-paper/80 pt-5 text-center text-xs text-ink-secondary">
        Remembered your password?{" "}
        <Link href="/login" className="font-medium text-deep-green underline-offset-4 hover:underline">
          Log in
        </Link>
      </div>
    </div>
  );
}

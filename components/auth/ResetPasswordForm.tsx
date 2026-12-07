"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { invalidateSessionStatusCache } from "@/components/auth/session-status-cache";
import type { ApiResponse } from "@/types/api";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);
    if (password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match. Please re-enter them.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const json = (await res.json()) as ApiResponse<{ updated: boolean }>;
      if (!res.ok || !json.success) {
        setErrorMessage(
          !json.success
            ? json.error.message
            : "Unable to update your password. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      invalidateSessionStatusCache();
      setUpdated(true);
      setTimeout(() => {
        router.push("/progress");
        router.refresh();
      }, 1000);
    } catch {
      setErrorMessage(
        "Unable to reach the server right now. Please check your connection and try again.",
      );
      setSubmitting(false);
    }
  };

  if (updated) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-deep-green/35 bg-surface-elevated p-7 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
        <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
          PASSWORD UPDATED
        </span>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
          You&apos;re all set
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          Your password has been updated. Taking you to your dashboard...
        </p>
        <div className="mt-6">
          <Link
            href="/progress"
            className="inline-flex items-center justify-center rounded-full bg-deep-green px-5 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720]"
          >
            Go to Dashboard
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
          NEW PASSWORD
        </span>
      </div>

      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        Choose a new password
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        Enter a new password of at least 8 characters for your SpeakWellAI account.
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
          <div className="flex items-center justify-between">
            <label
              htmlFor="reset-password"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              New Password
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
            id="reset-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
          >
            Confirm New Password
          </label>
          <input
            id="reset-confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your new password"
            className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
        >
          {submitting ? "Updating password..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}

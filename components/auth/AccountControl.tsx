"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { resetSessionClientCache } from "@/lib/practice/api-practice-service";
import type { SessionStatusData } from "@/types/api";
import {
  getClientSessionStatus,
  invalidateSessionStatusCache,
  isRegisteredAuthenticatedSession,
  subscribeSessionStatusInvalidation,
} from "./session-status-cache";

export function AccountControl() {
  const router = useRouter();
  const [session, setSession] = useState<SessionStatusData | null>(null);
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadSession = () => {
      void getClientSessionStatus().then((data) => {
        if (!cancelled && data) {
          setSession(data);
        }
      });
    };

    loadSession();
    const unsubscribe = subscribeSessionStatusInvalidation(loadSession);

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Best effort
    } finally {
      resetSessionClientCache();
      invalidateSessionStatusCache();
      try {
        sessionStorage.removeItem("speakwell-selected-category");
        sessionStorage.removeItem("speakwell-selected-difficulty");
        sessionStorage.removeItem("speakwell-selected-language");
      } catch {
        // Ignore storage errors
      }
      setSession({
        authenticated: false,
        status: "unauthenticated",
        isGuest: false,
        canUpgrade: false,
        user: null,
      });
      setLoggingOut(false);
      setOpen(false);
      router.push("/");
      router.refresh();
    }
  };

  const isRegistered = isRegisteredAuthenticatedSession(session);
  const displayName = isRegistered
    ? session?.user?.displayName || session?.user?.email || "Account"
    : "Account";
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu (${displayName})`}
        className="inline-flex h-9 items-center gap-2 rounded-full border border-border-paper bg-surface-elevated/85 px-2.5 text-xs font-medium text-ink transition-colors duration-200 hover:border-olive hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer sm:px-3"
      >
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
            isRegistered
              ? "bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
              : "bg-surface text-olive border border-border-paper"
          }`}
          aria-hidden="true"
        >
          {isRegistered && initial ? (
            initial
          ) : (
            <svg
              className="h-3 w-3"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          )}
        </span>

        <span className="hidden max-w-[110px] truncate sm:inline">
          {displayName}
        </span>

        <svg
          className={`h-3 w-3 text-ink-secondary transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account options"
          className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-border-paper bg-surface-elevated p-2 shadow-[0_18px_38px_-16px_var(--paper-shadow)]"
        >
          <div className="border-b border-border-paper/70 px-3 py-2">
            <p className="truncate text-xs font-semibold text-ink">
              {displayName}
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-ink-secondary">
              {isRegistered
                ? session?.user?.email ?? "Signed in"
                : session?.isGuest
                  ? "Guest session"
                  : "Not signed in"}
            </p>
          </div>

          <div className="mt-1.5 flex flex-col gap-0.5">
            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
            >
              Profile &amp; Preferences
            </Link>

            {isRegistered ? (
              <button
                type="button"
                role="menuitem"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-terracotta transition-colors hover:bg-terracotta/10 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            ) : (
              <>
                <Link
                  href="/signup"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-deep-green transition-colors hover:bg-deep-green/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
                >
                  Create account
                </Link>
                <Link
                  href="/login"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { resetSessionClientCache } from "@/lib/practice/api-practice-service";
import type { ApiResponse, SessionStatusData } from "@/types/api";

export function AccountControl() {
  const router = useRouter();
  const [session, setSession] = useState<SessionStatusData | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/session", { method: "GET", credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: ApiResponse<SessionStatusData> | null) => {
        if (!cancelled && json?.success) {
          setSession(json.data);
        }
      })
      .catch(() => {
        // Non-blocking: guest access remains unaffected
      });

    return () => {
      cancelled = true;
    };
  }, []);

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
      router.push("/");
      router.refresh();
    }
  };

  if (session?.authenticated && !session.isGuest && session.user) {
    const label =
      session.user.displayName || session.user.email || "Account";

    return (
      <div className="flex items-center gap-2">
        <Link
          href="/profile"
          className="inline-flex max-w-[140px] items-center truncate rounded-full border border-border-paper bg-surface-elevated/80 px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:border-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          title={session.user.email ?? label}
        >
          <span className="truncate">{label}</span>
        </Link>
        <button
          type="button"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="rounded-full border border-border-paper bg-bg px-3 py-1.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-terracotta hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          {loggingOut ? "..." : "Log out"}
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/profile"
        className="hidden md:inline-flex rounded-full px-2.5 py-1.5 font-mono text-[11px] text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
      >
        Preferences
      </Link>
      <Link
        href="/login"
        className="whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green sm:px-2.5 sm:py-1.5 sm:text-xs"
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className="hidden sm:inline-flex rounded-full border border-border-paper bg-surface-elevated/80 px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-olive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
      >
        Sign up
      </Link>
    </div>
  );
}

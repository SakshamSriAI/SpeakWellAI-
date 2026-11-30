import Link from "next/link";
import type { PracticeSessionListItem } from "@/types/practice-ui";

interface RecentSessionsProps {
  sessions: PracticeSessionListItem[];
  loading: boolean;
  error: string | null;
  isMockMode: boolean;
  onRetry: () => void;
  onStartPractice?: () => void;
  startingSession?: boolean;
}

function formatSessionDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return iso;
  }
}

function formatDifficulty(
  difficulty: PracticeSessionListItem["difficulty"],
): string {
  if (!difficulty) return "—";
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

function getStatusBadge(status: PracticeSessionListItem["status"]) {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        className:
          "border-[#134E43]/25 bg-[#EBF4F1] text-[#134E43] dark:border-deep-green/35 dark:bg-deep-green/15 dark:text-deep-green",
      };
    case "in_progress":
      return {
        label: "In progress",
        className:
          "border-[#A15C25]/25 bg-[#F7EDE2] text-[#A15C25] dark:border-terracotta/40 dark:bg-terracotta/15 dark:text-terracotta",
      };
    case "abandoned":
      return {
        label: "Ended",
        className:
          "border-[#E8E1D5] bg-[#FAF8F5] text-[#737772] dark:border-border-paper dark:bg-surface dark:text-ink-secondary",
      };
  }
}

function getSessionAction(session: PracticeSessionListItem): {
  label: string;
  href: string | null;
} {
  const difficultyQuery = session.difficulty
    ? `&difficulty=${encodeURIComponent(session.difficulty)}`
    : "";

  if (session.status === "completed") {
    return {
      label: "View feedback",
      href: `/practice/feedback?sessionId=${encodeURIComponent(
        session.id,
      )}&category=${encodeURIComponent(session.categoryId)}${difficultyQuery}`,
    };
  }

  if (session.status === "in_progress") {
    return {
      label: "Resume session",
      href: `/practice/session?sessionId=${encodeURIComponent(
        session.id,
      )}&category=${encodeURIComponent(session.categoryId)}${difficultyQuery}`,
    };
  }

  return {
    label: "Session ended",
    href: null,
  };
}

export function RecentSessions({
  sessions,
  loading,
  error,
  isMockMode,
  onRetry,
  onStartPractice,
  startingSession = false,
}: RecentSessionsProps) {
  return (
    <section className="mt-12" aria-label="Your speaking journal">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#161917] dark:text-ink">
            Your speaking journal
          </h2>
          {!loading && !error && (
            <span className="rounded-full border border-[#E8E1D5] bg-[#FCFAF6] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#737772] dark:border-border-paper dark:bg-surface-elevated dark:text-ink-secondary">
              {sessions.length}{" "}
              {sessions.length === 1 ? "session" : "sessions"}
            </span>
          )}
        </div>

        {isMockMode && (
          <span className="font-mono text-[10px] tracking-wider text-[#A15C25] uppercase dark:text-terracotta">
            DEMO HISTORY
          </span>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div
          className="mt-4 divide-y divide-[#E8E1D5] rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] px-5 dark:divide-border-paper dark:border-border-paper dark:bg-surface-elevated/60"
          role="status"
          aria-live="polite"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center justify-between py-4">
              <div className="space-y-2">
                <div className="h-4 w-44 rounded bg-[#E8E1D5]/70 animate-pulse dark:bg-surface" />
                <div className="h-3 w-32 rounded bg-[#E8E1D5]/50 animate-pulse dark:bg-surface/80" />
              </div>
              <div className="h-6 w-24 rounded-full bg-[#E8E1D5]/70 animate-pulse dark:bg-surface" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#A15C25]/35 bg-[#F7EDE2] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-terracotta/45 dark:bg-terracotta/10"
          role="alert"
        >
          <p className="text-sm text-[#161917] dark:text-ink">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-full border border-[#E8E1D5] bg-[#FCFAF6] px-4 py-1.5 font-mono text-xs text-[#161917] transition-colors hover:border-[#134E43] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:border-border-paper dark:bg-bg dark:text-ink dark:hover:border-olive dark:focus-visible:outline-deep-green"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && sessions.length === 0 && (
        <div className="mt-4 rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-7 text-center sm:p-9 dark:border-border-paper dark:bg-surface-elevated">
          <p className="font-display text-lg font-semibold text-[#161917] dark:text-ink">
            Your speaking journey starts here.
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#737772] dark:text-ink-secondary">
            Complete your first practice session and your progress will appear here.
          </p>
          {onStartPractice && (
            <button
              type="button"
              disabled={startingSession}
              onClick={onStartPractice}
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#134E43] px-6 py-3 text-sm font-medium text-[#F3EBDD] transition-colors hover:bg-[#0F3F36] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:bg-deep-green dark:text-[#292720] dark:hover:opacity-90 dark:focus-visible:outline-deep-green"
            >
              <span>{startingSession ? "Starting..." : "Start Practising"}</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      )}

      {/* Desktop / Tablet Session Table */}
      {!loading && !error && sessions.length > 0 && (
        <>
          <div className="mt-4 hidden overflow-x-auto rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] md:block dark:border-border-paper dark:bg-surface-elevated">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E8E1D5] bg-[#FAF8F5] font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:border-border-paper dark:bg-bg-secondary/60 dark:text-ink-secondary">
                  <th scope="col" className="px-5 py-3.5">
                    Situation &amp; Prompt
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Difficulty
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E1D5]/80 dark:divide-border-paper/70">
                {sessions.map((session) => {
                  const badge = getStatusBadge(session.status);
                  const action = getSessionAction(session);
                  return (
                    <tr
                      key={session.id}
                      className="transition-colors hover:bg-[#FAF8F5] dark:hover:bg-surface/40"
                    >
                      <td className="px-5 py-4 align-middle">
                        <p className="font-display text-sm font-semibold text-[#161917] dark:text-ink">
                          {session.categoryTitle}
                        </p>
                        {(typeof session.attemptCount === "number" ||
                          typeof session.overallScore === "number") && (
                          <p className="mt-0.5 font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
                            {typeof session.attemptCount === "number" && (
                              <span>
                                {session.attemptCount}{" "}
                                {session.attemptCount === 1
                                  ? "attempt"
                                  : "attempts"}
                              </span>
                            )}
                            {typeof session.attemptCount === "number" &&
                              typeof session.overallScore === "number" &&
                              " · "}
                            {typeof session.overallScore === "number" && (
                              <span className="font-medium text-[#134E43] dark:text-deep-green">
                                Score {session.overallScore}/100
                              </span>
                            )}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-middle">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-middle font-mono text-xs text-[#737772] whitespace-nowrap dark:text-ink-secondary">
                        {formatSessionDate(
                          session.completedAt ?? session.startedAt,
                        )}
                      </td>

                      <td className="px-4 py-4 align-middle text-xs font-medium text-[#161917] dark:text-ink">
                        {formatDifficulty(session.difficulty)}
                      </td>

                      <td className="px-5 py-4 text-right align-middle whitespace-nowrap">
                        {action.href ? (
                          <Link
                            href={action.href}
                            className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#134E43] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#134E43] dark:text-deep-green dark:focus-visible:outline-deep-green"
                          >
                            <span>{action.label}</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                        ) : (
                          <span className="font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
                            {action.label}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Session Cards */}
          <ul className="mt-4 space-y-3 md:hidden">
            {sessions.map((session) => {
              const badge = getStatusBadge(session.status);
              const action = getSessionAction(session);
              return (
                <li
                  key={session.id}
                  className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-4 dark:border-border-paper dark:bg-surface-elevated"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-semibold text-[#161917] dark:text-ink">
                        {session.categoryTitle}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
                        {formatSessionDate(
                          session.completedAt ?? session.startedAt,
                        )}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E1D5]/80 pt-3 dark:border-border-paper/70">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
                      <span>{formatDifficulty(session.difficulty)}</span>
                      {typeof session.overallScore === "number" && (
                        <span className="font-medium text-[#134E43] dark:text-deep-green">
                          · Score {session.overallScore}/100
                        </span>
                      )}
                    </div>

                    {action.href ? (
                      <Link
                        href={action.href}
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#134E43] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#134E43] dark:text-deep-green dark:focus-visible:outline-deep-green"
                      >
                        <span>{action.label}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    ) : (
                      <span className="font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
                        {action.label}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

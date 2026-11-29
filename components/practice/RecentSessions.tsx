import Link from "next/link";
import type { PracticeSessionListItem } from "@/types/practice-ui";

interface RecentSessionsProps {
  sessions: PracticeSessionListItem[];
  loading: boolean;
  error: string | null;
  isMockMode: boolean;
  onRetry: () => void;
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

function getStatusBadge(status: PracticeSessionListItem["status"]) {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        className:
          "border-deep-green/35 bg-deep-green/10 text-deep-green",
      };
    case "in_progress":
      return {
        label: "In progress",
        className:
          "border-terracotta/40 bg-terracotta/12 text-terracotta",
      };
    case "abandoned":
      return {
        label: "Ended",
        className:
          "border-border-paper bg-surface text-ink-secondary",
      };
  }
}

export function RecentSessions({
  sessions,
  loading,
  error,
  isMockMode,
  onRetry,
}: RecentSessionsProps) {
  return (
    <section className="mt-12" aria-label="Recent practice sessions">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-olive uppercase">
            RECENT SESSIONS
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
            Your speaking journal
          </h2>
        </div>

        {isMockMode && (
          <span className="font-mono text-[10px] tracking-wider text-terracotta uppercase">
            DEMO HISTORY
          </span>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div
          className="mt-5 divide-y divide-border-paper rounded-2xl border border-border-paper bg-surface-elevated/60 px-5"
          role="status"
          aria-live="polite"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center justify-between py-4">
              <div className="space-y-2">
                <div className="h-4 w-40 rounded bg-surface animate-pulse" />
                <div className="h-3 w-28 rounded bg-surface/80 animate-pulse" />
              </div>
              <div className="h-6 w-20 rounded-full bg-surface animate-pulse" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          className="mt-5 flex flex-col gap-3 rounded-2xl border border-terracotta/45 bg-terracotta/10 p-5 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <p className="text-sm text-ink">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-full border border-border-paper bg-bg px-4 py-1.5 font-mono text-xs text-ink transition-colors hover:border-olive cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && sessions.length === 0 && (
        <div className="mt-5 rounded-2xl border border-dashed border-border-paper bg-bg-secondary/50 p-6 sm:p-8">
          <p className="font-display text-lg font-medium text-ink">
            Your journal is ready for its first entry.
          </p>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-secondary">
            Choose any situation above and record your first response—even 30 seconds is a great
            start. Completed and in-progress sessions will appear here.
          </p>
        </div>
      )}

      {/* Editorial Session List */}
      {!loading && !error && sessions.length > 0 && (
        <ul className="mt-5 divide-y divide-border-paper border-y border-border-paper">
          {sessions.map((session, index) => {
            const isLatest = index === 0;
            const badge = getStatusBadge(session.status);
            const difficultyQuery = session.difficulty
              ? `&difficulty=${encodeURIComponent(session.difficulty)}`
              : "";
            const href =
              session.status === "completed"
                ? `/practice/feedback?sessionId=${encodeURIComponent(
                    session.id,
                  )}&category=${encodeURIComponent(session.categoryId)}${difficultyQuery}`
                : session.status === "in_progress"
                  ? `/practice/session?sessionId=${encodeURIComponent(
                      session.id,
                    )}&category=${encodeURIComponent(session.categoryId)}${difficultyQuery}`
                  : null;

            return (
              <li
                key={session.id}
                className={`group flex flex-col gap-3 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-2 ${
                  isLatest ? "bg-surface-elevated/45" : "hover:bg-surface-elevated/35"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isLatest && (
                      <span className="rounded bg-olive/18 px-2 py-0.5 font-mono text-[10px] font-medium tracking-wider text-olive uppercase">
                        LATEST
                      </span>
                    )}
                    <span className="font-display text-base font-semibold text-ink sm:text-lg">
                      {session.categoryTitle}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-secondary">
                    <span>{formatSessionDate(session.completedAt ?? session.startedAt)}</span>
                    {session.difficulty && (
                      <span className="uppercase text-olive">
                        {session.difficulty}
                      </span>
                    )}
                    {typeof session.attemptCount === "number" && (
                      <span>
                        {session.attemptCount}{" "}
                        {session.attemptCount === 1 ? "attempt" : "attempts"}
                      </span>
                    )}
                    {typeof session.overallScore === "number" && (
                      <span className="text-deep-green font-medium">
                        Score: {session.overallScore}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {href ? (
                    <Link
                      href={href}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-deep-green transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
                    >
                      <span>
                        {session.status === "completed"
                          ? "View feedback"
                          : "Resume session"}
                      </span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <span className="font-mono text-[11px] text-ink-secondary">
                      Session ended
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

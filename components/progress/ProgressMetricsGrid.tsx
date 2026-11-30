"use client";

import type {
  ProgressDeliveryMetrics,
  ProgressSummaryMetrics,
  ProgressTrendPoint,
} from "@/types/practice-ui";

interface ProgressMetricsGridProps {
  summary: ProgressSummaryMetrics;
  scoreTrend: ProgressTrendPoint[];
  deliveryMetrics?: ProgressDeliveryMetrics | null;
}

function formatPracticeTime(totalSeconds: number | null): string {
  if (totalSeconds === null || totalSeconds <= 0) return "0m";
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = totalSeconds / 3600;
  return `${hours.toFixed(1)}h`;
}

export function ProgressMetricsGrid({
  summary,
  scoreTrend,
  deliveryMetrics,
}: ProgressMetricsGridProps) {
  // Sessions in last 7 days
  const nowMs = new Date().getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const recent7dSessions = scoreTrend.filter((p) => {
    const t = new Date(p.completedAt).getTime();
    return Number.isFinite(t) && nowMs - t <= sevenDaysMs;
  }).length;

  // Score delta (latest vs first in available trend)
  const scoreDelta =
    scoreTrend.length >= 2
      ? scoreTrend[scoreTrend.length - 1].overallScore -
        scoreTrend[0].overallScore
      : null;

  // Consistency percentage over a 30-day window (or 0 if no practice days)
  const consistencyPct =
    summary.distinctPracticeDays > 0
      ? Math.min(100, Math.round((summary.distinctPracticeDays / 30) * 100))
      : 0;

  // Mini bars for completed sessions (last 5 score points normalized)
  const sessionBars =
    scoreTrend.length > 0
      ? scoreTrend.slice(-5).map((p) => Math.max(25, Math.min(100, p.overallScore)))
      : [20, 20, 20, 20, 20];

  // Mini sparkline coordinates for average score
  const sparkPoints = scoreTrend.slice(-6);
  const sparkCoords =
    sparkPoints.length >= 2
      ? sparkPoints
          .map((p, idx) => {
            const x = (idx / (sparkPoints.length - 1)) * 68 + 4;
            const y = 24 - (Math.max(0, Math.min(100, p.overallScore)) / 100) * 20;
            return `${x},${y}`;
          })
          .join(" ")
      : null;

  return (
    <section
      aria-label="Progress summary metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* 1. Completed Sessions */}
      <div className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-5 shadow-xs dark:border-border-paper dark:bg-surface-elevated">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
            COMPLETED SESSIONS
          </span>
          {recent7dSessions > 0 && (
            <span className="font-mono text-[11px] font-medium text-[#134E43] dark:text-deep-green">
              +{recent7dSessions} wk
            </span>
          )}
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="font-display text-3xl font-semibold text-[#161917] tabular-nums dark:text-ink">
            {summary.totalCompletedSessions}
          </p>
          <div className="flex h-6 items-end gap-1" aria-hidden="true">
            {sessionBars.map((h, i) => (
              <span
                key={i}
                className={`w-1.5 rounded-t-sm ${
                  i === sessionBars.length - 1 && summary.totalCompletedSessions > 0
                    ? "bg-[#134E43] dark:bg-deep-green"
                    : "bg-[#134E43]/25 dark:bg-deep-green/30"
                }`}
                style={{ height: `${Math.max(20, h * 0.24)}px` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 2. Average Score */}
      <div className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-5 shadow-xs dark:border-border-paper dark:bg-surface-elevated">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
            AVERAGE SCORE
          </span>
          {scoreDelta !== null && (
            <span
              className={`font-mono text-[11px] font-medium ${
                scoreDelta >= 0
                  ? "text-[#134E43] dark:text-deep-green"
                  : "text-[#A15C25] dark:text-terracotta"
              }`}
            >
              {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts
            </span>
          )}
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="font-display text-3xl font-semibold text-[#161917] tabular-nums dark:text-ink">
            {summary.averageOverallScore !== null
              ? summary.averageOverallScore
              : "—"}
          </p>
          {sparkCoords && (
            <svg
              viewBox="0 0 76 28"
              className="h-7 w-20 text-[#134E43] dark:text-deep-green"
              aria-hidden="true"
            >
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkCoords}
              />
            </svg>
          )}
        </div>
      </div>

      {/* 3. Consistency */}
      <div className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-5 shadow-xs dark:border-border-paper dark:bg-surface-elevated">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
            CONSISTENCY
          </span>
          <span className="font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
            {summary.distinctPracticeDays}{" "}
            {summary.distinctPracticeDays === 1 ? "day" : "days"}
          </span>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-display text-3xl font-semibold text-[#161917] tabular-nums dark:text-ink">
            {consistencyPct}%
          </p>
          {deliveryMetrics?.naturalPaceSharePct !== null &&
            deliveryMetrics?.naturalPaceSharePct !== undefined && (
              <span className="text-[11px] text-[#737772] dark:text-ink-secondary">
                {deliveryMetrics.naturalPaceSharePct}% natural pace
              </span>
            )}
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DD] dark:bg-surface">
          <div
            className="h-full rounded-full bg-[#134E43] transition-all duration-300 dark:bg-deep-green"
            style={{ width: `${consistencyPct}%` }}
          />
        </div>
      </div>

      {/* 4. Practice Time */}
      <div className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-5 shadow-xs dark:border-border-paper dark:bg-surface-elevated">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
            PRACTICE TIME
          </span>
          <span className="font-mono text-[11px] text-[#737772] dark:text-ink-secondary">
            Recorded
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <p className="font-display text-3xl font-semibold text-[#161917] tabular-nums dark:text-ink">
            {formatPracticeTime(summary.totalPracticeSeconds)}
          </p>
          <span className="text-xs text-[#737772] dark:text-ink-secondary">
            total speaking
          </span>
        </div>
      </div>
    </section>
  );
}

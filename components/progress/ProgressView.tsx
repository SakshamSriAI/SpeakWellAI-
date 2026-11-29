"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PersonalLearningPath } from "@/components/progress/PersonalLearningPath";
import { ScoreTrendChart } from "@/components/progress/ScoreTrendChart";
import { practiceService } from "@/lib/practice/practice-service";
import type {
  PersonalLearningPathData,
  ProgressDashboardData,
  UserProfile,
} from "@/types/practice-ui";

function formatDuration(totalSeconds: number | null): string {
  if (totalSeconds === null || totalSeconds <= 0) {
    return "Not recorded yet";
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  if (seconds === 0) {
    return `${minutes}m`;
  }
  return `${minutes}m ${seconds}s`;
}

function formatActivityDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recent";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDifficultyLabel(
  difficulty: "beginner" | "intermediate" | "advanced" | null | undefined,
): string | null {
  if (!difficulty) return null;
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
}

export function ProgressView() {
  const [data, setData] = useState<ProgressDashboardData | null>(null);
  const [learningPath, setLearningPath] =
    useState<PersonalLearningPathData | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const tzOffset = new Date().getTimezoneOffset();
    const [progressRes, learningPathRes, profileRes] = await Promise.all([
      practiceService.getProgress(tzOffset),
      practiceService.getLearningPath().catch(() => null),
      practiceService.getProfile().catch(() => null),
    ]);
    return { progressRes, learningPathRes, profileRes };
  }, []);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const { progressRes, learningPathRes, profileRes } =
        await fetchDashboardData();
      setData(progressRes);
      setLearningPath(learningPathRes);
      setProfile(profileRes);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Unable to load your speaking progress right now.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then(({ progressRes, learningPathRes, profileRes }) => {
        if (!active) return;
        setData(progressRes);
        setLearningPath(learningPathRes);
        setProfile(profileRes);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        const msg =
          error instanceof Error
            ? error.message
            : "Unable to load your speaking progress right now.";
        setErrorMessage(msg);
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="space-y-6">
          <div className="h-8 w-56 animate-pulse rounded-lg bg-surface" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl border border-border-paper bg-surface-elevated"
              />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-64 animate-pulse rounded-2xl border border-border-paper bg-surface-elevated lg:col-span-2" />
            <div className="h-64 animate-pulse rounded-2xl border border-border-paper bg-surface-elevated" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-terracotta/40 bg-surface-elevated p-6 sm:p-8">
          <p className="font-mono text-xs tracking-[0.14em] text-terracotta uppercase">
            PROGRESS UNAVAILABLE
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
            Could not load your progress
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            {errorMessage ?? "Please try refreshing your speaking progress."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-full bg-deep-green px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-deep-green/90"
            >
              Try again
            </button>
            <Link
              href="/practice"
              className="rounded-full border border-border-paper bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive"
            >
              Back to Practice Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { summary } = data;
  const isGuest = profile?.isAnonymous ?? true;
  const hasCompletedSessions = summary.totalCompletedSessions > 0;
  const hasEvaluations = summary.averageOverallScore !== null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-olive uppercase">
            SPEAKING PROGRESS
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {profile?.displayName
              ? `${profile.displayName}'s Progress`
              : "Your Speaking Progress"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            Track your completed sessions, score trends, and skill strengths so
            every practice builds steady confidence.
          </p>
        </div>

        <Link
          href="/practice"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-deep-green px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-deep-green/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          <span>Start a practice</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {/* Guest vs Registered Notice */}
      {isGuest && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-olive/35 bg-surface-elevated/90 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">
              You are viewing your guest session progress
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Create a free account to keep your speaking history, streaks, and
              scores across devices.
            </p>
          </div>
          <Link
            href="/signup?next=/progress"
            className="inline-flex shrink-0 items-center justify-center rounded-full border border-deep-green/40 bg-deep-green/10 px-4 py-2 text-xs font-medium text-deep-green transition-colors hover:bg-deep-green/15"
          >
            Save progress with an account
          </Link>
        </div>
      )}

      {/* Personal Learning Path */}
      <PersonalLearningPath data={learningPath} />

      {/* Overview Metrics */}
      <section
        aria-label="Progress summary metrics"
        className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
            Completed Sessions
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">
            {summary.totalCompletedSessions}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {hasCompletedSessions
              ? "Finished speaking sessions"
              : "Complete a session to begin"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
            Average Overall Score
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-deep-green">
            {summary.averageOverallScore !== null
              ? `${summary.averageOverallScore}`
              : "—"}
            {summary.averageOverallScore !== null && (
              <span className="ml-1 text-base font-normal text-ink-muted">
                / 100
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {hasEvaluations
              ? "Across evaluated attempts"
              : "Appears after first evaluation"}
          </p>
        </div>

        <div className="rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
            Practice Consistency
          </p>
          <p className="mt-2 font-display text-3xl font-semibold text-ink">
            {summary.distinctPracticeDays}{" "}
            <span className="text-base font-normal text-ink-muted">
              {summary.distinctPracticeDays === 1 ? "day" : "days"}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            Streak: {summary.currentStreakDays}d · Best:{" "}
            {summary.bestStreakDays}d
          </p>
        </div>

        <div className="rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
            Total Practice Time
          </p>
          <p className="mt-2 font-display text-2xl font-semibold text-ink sm:text-3xl">
            {formatDuration(summary.totalPracticeSeconds)}
          </p>
          <p className="mt-1 text-xs text-ink-secondary">
            {summary.totalPracticeSeconds !== null
              ? "Recorded speaking duration"
              : "Shown when recordings have duration"}
          </p>
        </div>
      </section>

      {data.deliveryMetrics && data.deliveryMetrics.trackedAttemptCount > 0 && (
        <section
          aria-label="Live delivery trends"
          className="mt-6 rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] tracking-[0.14em] text-olive uppercase">
                DELIVERY TRENDS
              </p>
              <h2 className="mt-0.5 font-display text-lg font-semibold text-ink">
                Live speaking habits
              </h2>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Across {data.deliveryMetrics.trackedAttemptCount} tracked{" "}
              {data.deliveryMetrics.trackedAttemptCount === 1
                ? "attempt"
                : "attempts"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border-paper/80 bg-bg/60 px-3.5 py-2.5">
              <span className="font-mono text-[10px] text-ink-muted uppercase">
                Avg Speed
              </span>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
                {data.deliveryMetrics.averageWpm !== null
                  ? `${data.deliveryMetrics.averageWpm} WPM`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border-paper/80 bg-bg/60 px-3.5 py-2.5">
              <span className="font-mono text-[10px] text-ink-muted uppercase">
                Natural Pace
              </span>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums text-deep-green">
                {data.deliveryMetrics.naturalPaceSharePct !== null
                  ? `${data.deliveryMetrics.naturalPaceSharePct}%`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border-paper/80 bg-bg/60 px-3.5 py-2.5">
              <span className="font-mono text-[10px] text-ink-muted uppercase">
                Avg Fillers
              </span>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
                {data.deliveryMetrics.averageFillerCount !== null
                  ? data.deliveryMetrics.averageFillerCount
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border-paper/80 bg-bg/60 px-3.5 py-2.5">
              <span className="font-mono text-[10px] text-ink-muted uppercase">
                Avg Long Pauses
              </span>
              <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
                {data.deliveryMetrics.averageLongPauseCount !== null
                  ? data.deliveryMetrics.averageLongPauseCount
                  : "—"}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Score Trend + Your Next Focus */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs lg:col-span-2">
          <div className="mb-4">
            <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
              SCORE TREND
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Overall score over time
            </h2>
          </div>
          <ScoreTrendChart points={data.scoreTrend} />
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-olive/35 bg-surface-elevated p-6 shadow-xs">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
              COACHING ACTION
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Your next focus
            </h2>

            <div className="mt-4 space-y-4">
              {data.nextFocus.map((item) => {
                const categoryUi = practiceService.getCategoryById(
                  item.recommendedCategory,
                );
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border-paper bg-bg/70 p-4"
                  >
                    <h3 className="font-display text-sm font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                      {item.description}
                    </p>
                    <Link
                      href={`/practice/session?category=${encodeURIComponent(categoryUi.id)}`}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-deep-green hover:underline"
                    >
                      <span>{item.ctaLabel}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Skill Breakdown */}
      <section className="mt-8 rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
              SKILL BREAKDOWN
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Average scores across five dimensions
            </h2>
          </div>
          {data.lowestSkill && (
            <span className="rounded-full border border-terracotta/30 bg-terracotta/10 px-3 py-1 text-xs font-medium text-terracotta">
              Lowest area: {data.lowestSkill.label} (
              {data.lowestSkill.averageScore}/100)
            </span>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {data.skillAverages.map((skill) => {
            const isLowest = data.lowestSkill?.key === skill.key;
            const widthPct =
              skill.averageScore !== null
                ? Math.max(4, Math.min(100, skill.averageScore))
                : 0;
            return (
              <div
                key={skill.key}
                className="rounded-xl border border-border-paper bg-bg/60 p-4"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-ink">
                    {skill.label}
                  </span>
                  <span className="font-mono text-sm font-semibold text-ink">
                    {skill.averageScore !== null
                      ? `${skill.averageScore}`
                      : "—"}
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isLowest ? "bg-terracotta" : "bg-deep-green"
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <p className="mt-2 font-mono text-[11px] text-ink-muted">
                  {skill.evaluationCount > 0
                    ? `${skill.evaluationCount} ${
                        skill.evaluationCount === 1 ? "eval" : "evals"
                      }`
                    : "No data yet"}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Strengths & Improvement Areas */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-deep-green uppercase">
            WHAT YOU DO WELL
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Recurring strengths
          </h2>

          {data.topStrengths.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {data.topStrengths.map((item) => (
                <li
                  key={item.text}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border-paper bg-bg/50 px-3.5 py-2.5 text-sm text-ink-secondary"
                >
                  <span>{item.text}</span>
                  {item.count > 1 && (
                    <span className="shrink-0 rounded-full bg-deep-green/12 px-2 py-0.5 font-mono text-[11px] text-deep-green">
                      ×{item.count}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-ink-secondary">
              Your recurring strengths from Gemini feedback will appear here
              once you complete an evaluation.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-terracotta uppercase">
            WHERE TO IMPROVE
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Common improvement areas
          </h2>

          {data.topImprovementAreas.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {data.topImprovementAreas.map((item) => (
                <li
                  key={item.text}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border-paper bg-bg/50 px-3.5 py-2.5 text-sm text-ink-secondary"
                >
                  <span>{item.text}</span>
                  {item.count > 1 && (
                    <span className="shrink-0 rounded-full bg-terracotta/15 px-2 py-0.5 font-mono text-[11px] text-terracotta">
                      ×{item.count}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-ink-secondary">
              Specific suggestions from your speaking evaluations will be
              grouped here automatically.
            </p>
          )}
        </section>
      </div>

      {/* Category & Difficulty Breakdown */}
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
            BY CATEGORY
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Topics practiced
          </h2>

          {data.categoryBreakdown.length > 0 ? (
            <div className="mt-4 space-y-3">
              {data.categoryBreakdown.map((item) => {
                const cat = practiceService.getCategoryById(item.category);
                return (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-paper bg-bg/50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {cat.title}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {item.sessionCount}{" "}
                        {item.sessionCount === 1 ? "session" : "sessions"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface px-3 py-1 font-mono text-xs font-semibold text-deep-green">
                      Avg {item.averageOverallScore}/100
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-secondary">
              Categories appear here once you complete at least one evaluated
              session.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
          <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
            BY DIFFICULTY
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-ink">
            Prompt complexity
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Higher levels ask harder follow-ups, so read scores alongside level.
          </p>

          {data.difficultyBreakdown.length > 0 ? (
            <div className="mt-4 space-y-3">
              {data.difficultyBreakdown.map((item) => (
                <div
                  key={item.difficulty}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-paper bg-bg/50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {formatDifficultyLabel(item.difficulty)}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {item.sessionCount}{" "}
                      {item.sessionCount === 1 ? "session" : "sessions"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink">
                    Avg {item.averageOverallScore}/100
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-secondary">
              Difficulty averages appear once you complete sessions with a
              selected level.
            </p>
          )}

          {data.untaggedDifficultySessionCount > 0 && (
            <p className="mt-3 text-xs text-ink-muted">
              {data.untaggedDifficultySessionCount} earlier{" "}
              {data.untaggedDifficultySessionCount === 1
                ? "session"
                : "sessions"}{" "}
              did not record a difficulty level and are excluded above.
            </p>
          )}
        </section>
      </div>

      {/* Recent Activity */}
      <section className="mt-8 rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] text-olive uppercase">
              RECENT ACTIVITY
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Latest practice sessions
            </h2>
          </div>
          <Link
            href="/practice"
            className="text-xs font-medium text-deep-green hover:underline"
          >
            Open Practice Studio →
          </Link>
        </div>

        {data.recentActivity.length > 0 ? (
          <div className="mt-4 divide-y divide-border-paper/70">
            {data.recentActivity.map((item) => {
              const cat = practiceService.getCategoryById(item.category);
              const diffLabel = formatDifficultyLabel(item.difficulty);
              const href =
                item.status === "completed"
                  ? `/practice/feedback?sessionId=${encodeURIComponent(item.sessionId)}`
                  : `/practice/session?sessionId=${encodeURIComponent(item.sessionId)}&category=${encodeURIComponent(cat.id)}`;

              return (
                <Link
                  key={item.sessionId}
                  href={href}
                  className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-bg/40 sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-lg"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        {cat.title}
                      </span>
                      {diffLabel && (
                        <span className="rounded-full border border-border-paper bg-surface px-2 py-0.5 font-mono text-[10px] text-ink-secondary">
                          {diffLabel}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          item.status === "completed"
                            ? "bg-deep-green/12 text-deep-green"
                            : "bg-terracotta/15 text-terracotta"
                        }`}
                      >
                        {item.status === "completed"
                          ? "Completed"
                          : item.status === "in_progress"
                            ? "In progress"
                            : "Abandoned"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatActivityDate(item.completedAt ?? item.startedAt)} ·{" "}
                      {item.attemptCount}{" "}
                      {item.attemptCount === 1 ? "attempt" : "attempts"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {item.overallScore !== null && (
                      <span className="font-mono text-sm font-semibold text-deep-green">
                        {item.overallScore}/100
                      </span>
                    )}
                    <span className="text-xs font-medium text-ink-secondary">
                      {item.status === "completed"
                        ? "View feedback →"
                        : "Resume →"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink-secondary">
            No practice sessions recorded yet. Start a session in the Practice
            Studio to see your activity here.
          </p>
        )}
      </section>
    </div>
  );
}

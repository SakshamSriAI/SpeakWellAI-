"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DailyStreakCard } from "@/components/progress/DailyStreakCard";
import { ProgressMetricsGrid } from "@/components/progress/ProgressMetricsGrid";
import { RecommendedPracticeCard } from "@/components/progress/RecommendedPracticeCard";
import { ScoreTrendChart } from "@/components/progress/ScoreTrendChart";
import { SkillRadarChart } from "@/components/progress/SkillRadarChart";
import { SpeakingInsightsSection } from "@/components/progress/SpeakingInsightsSection";
import { practiceService } from "@/lib/practice/practice-service";
import type {
  PersonalLearningPathData,
  ProgressDashboardData,
  UserProfile,
} from "@/types/practice-ui";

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
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="space-y-6">
          <div className="h-9 w-64 animate-pulse rounded-lg bg-[#E8E1D5]/70 dark:bg-surface" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-56 animate-pulse rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] lg:col-span-8 dark:border-border-paper dark:bg-surface-elevated" />
            <div className="h-56 animate-pulse rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] lg:col-span-4 dark:border-border-paper dark:bg-surface-elevated" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] dark:border-border-paper dark:bg-surface-elevated"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#A15C25]/35 bg-[#FCFAF6] p-6 sm:p-8 dark:border-terracotta/40 dark:bg-surface-elevated">
          <p className="font-mono text-xs tracking-[0.14em] text-[#A15C25] uppercase dark:text-terracotta">
            PROGRESS UNAVAILABLE
          </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-[#161917] dark:text-ink">
            Could not load your progress
          </h1>
          <p className="mt-2 text-sm text-[#737772] dark:text-ink-secondary">
            {errorMessage ?? "Please try refreshing your speaking progress."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="rounded-full bg-[#134E43] px-5 py-2.5 text-sm font-medium text-[#F3EBDD] transition-colors hover:bg-[#0F3F36] cursor-pointer dark:bg-deep-green dark:text-[#292720]"
            >
              Try again
            </button>
            <Link
              href="/practice"
              className="rounded-full border border-[#E8E1D5] bg-[#FAF8F5] px-5 py-2.5 text-sm font-medium text-[#161917] transition-colors hover:border-[#134E43] dark:border-border-paper dark:bg-surface dark:text-ink"
            >
              Go to Practice
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { summary } = data;
  const isGuest = profile?.isAnonymous ?? true;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* A. Dashboard Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-[#737772] uppercase dark:text-ink-secondary">
            SPEAKING PROGRESS
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#161917] sm:text-4xl dark:text-ink">
            {!isGuest && profile?.displayName
              ? `Welcome back, ${profile.displayName}`
              : "Your Speaking Progress"}
          </h1>
          {!isGuest &&
            (profile?.personalizedSummary ||
              learningPath?.recommendations[0]?.title) && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C615C] dark:text-ink-secondary">
                {profile?.personalizedSummary ??
                  `Your next step: ${learningPath?.recommendations[0]?.title}`}
              </p>
            )}
        </div>

        <Link
          href="/practice"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#E8E1D5] bg-[#FCFAF6] px-5 py-2.5 text-sm font-medium text-[#161917] transition-colors hover:border-[#134E43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:border-border-paper dark:bg-surface-elevated dark:text-ink dark:hover:border-olive dark:focus-visible:outline-deep-green"
        >
          <span>Custom practice</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {/* Guest notice */}
      {isGuest && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-border-paper dark:bg-surface-elevated">
          <div>
            <p className="text-sm font-medium text-[#161917] dark:text-ink">
              You are viewing your guest session progress
            </p>
            <p className="mt-0.5 text-xs text-[#737772] dark:text-ink-secondary">
              Create a free account to keep your speaking history, streaks, and
              scores across devices.
            </p>
          </div>
          <Link
            href="/signup?next=/progress"
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#EBF4F1] px-4 py-2 text-xs font-medium text-[#134E43] transition-opacity hover:opacity-90 dark:bg-deep-green/15 dark:text-deep-green"
          >
            Save progress with an account
          </Link>
        </div>
      )}

      {/* B & C. Top Row: Recommended Practice (8 cols) + Daily Streak (4 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RecommendedPracticeCard
            learningPath={learningPath}
            nextFocus={data.nextFocus}
          />
        </div>
        <div className="lg:col-span-4">
          <DailyStreakCard
            currentStreakDays={summary.currentStreakDays}
            bestStreakDays={summary.bestStreakDays}
            scoreTrend={data.scoreTrend}
            recentActivity={data.recentActivity}
          />
        </div>
      </div>

      {/* D. Four Statistics Cards */}
      <ProgressMetricsGrid
        summary={summary}
        scoreTrend={data.scoreTrend}
        deliveryMetrics={data.deliveryMetrics}
      />

      {/* E & F. Middle Row: Performance Trajectory (7 cols) + Skill Breakdown Radar (5 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ScoreTrendChart points={data.scoreTrend} />
        </div>
        <div className="lg:col-span-5">
          <SkillRadarChart
            skillAverages={data.skillAverages}
            skillTrends={learningPath?.profile.skillTrends}
            lowestSkill={data.lowestSkill}
          />
        </div>
      </div>

      {/* G. Speech Diagnostics / Speaking Insights */}
      <SpeakingInsightsSection
        topStrengths={data.topStrengths}
        topImprovementAreas={data.topImprovementAreas}
        categoryBreakdown={data.categoryBreakdown}
        difficultyBreakdown={data.difficultyBreakdown}
        deliveryMetrics={data.deliveryMetrics}
      />
    </div>
  );
}

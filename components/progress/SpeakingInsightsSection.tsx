"use client";

import { useState } from "react";
import { practiceService } from "@/lib/practice/practice-service";
import type {
  ProgressCategoryBreakdownItem,
  ProgressDeliveryMetrics,
  ProgressDifficultyBreakdownItem,
  ProgressInsightFrequency,
} from "@/types/practice-ui";

interface SpeakingInsightsSectionProps {
  topStrengths: ProgressInsightFrequency[];
  topImprovementAreas: ProgressInsightFrequency[];
  categoryBreakdown: ProgressCategoryBreakdownItem[];
  difficultyBreakdown: ProgressDifficultyBreakdownItem[];
  deliveryMetrics?: ProgressDeliveryMetrics | null;
}

type InsightTab = "strengths" | "improve" | "topic" | "difficulty";

const TABS: { id: InsightTab; label: string }[] = [
  { id: "strengths", label: "Strengths" },
  { id: "improve", label: "To improve" },
  { id: "topic", label: "By topic" },
  { id: "difficulty", label: "By difficulty" },
];

export function SpeakingInsightsSection({
  topStrengths,
  topImprovementAreas,
  categoryBreakdown,
  difficultyBreakdown,
  deliveryMetrics,
}: SpeakingInsightsSectionProps) {
  const [activeTab, setActiveTab] = useState<InsightTab>("strengths");

  const strengthCards: { title: string; subtitle: string }[] = topStrengths
    .slice(0, 3)
    .map((item) => ({
      title: item.text,
      subtitle:
        item.count > 1
          ? `Observed across ${item.count} evaluated sessions`
          : "Observed in your recent evaluation",
    }));

  if (
    strengthCards.length < 3 &&
    deliveryMetrics &&
    deliveryMetrics.trackedAttemptCount > 0 &&
    deliveryMetrics.averageWpm !== null
  ) {
    strengthCards.push({
      title: "Pace Stability",
      subtitle: `Average ${deliveryMetrics.averageWpm} WPM${
        deliveryMetrics.naturalPaceSharePct !== null
          ? ` · ${deliveryMetrics.naturalPaceSharePct}% natural pace`
          : ""
      }`,
    });
  }

  const improveCards: { title: string; subtitle: string }[] =
    topImprovementAreas.slice(0, 3).map((item) => ({
      title: item.text,
      subtitle:
        item.count > 1
          ? `Flagged in ${item.count} evaluated sessions`
          : "Suggested in your recent evaluation",
    }));

  if (
    improveCards.length < 3 &&
    deliveryMetrics &&
    deliveryMetrics.trackedAttemptCount > 0 &&
    deliveryMetrics.averageFillerCount !== null &&
    deliveryMetrics.averageFillerCount > 0
  ) {
    improveCards.push({
      title: "Reduce filler words",
      subtitle: `Average ${deliveryMetrics.averageFillerCount} fillers per tracked attempt`,
    });
  }

  return (
    <section
      aria-label="Speech diagnostics"
      className="rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 shadow-xs dark:border-border-paper dark:bg-surface-elevated"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#737772] uppercase dark:text-ink-secondary">
            SPEECH DIAGNOSTICS
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-[#161917] dark:text-ink">
            Speaking Insights
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Speaking insight categories"
          className="inline-flex flex-wrap rounded-full border border-[#E8E1D5] bg-[#EFE9DD]/70 p-1 dark:border-border-paper dark:bg-bg"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:focus-visible:outline-deep-green ${
                  selected
                    ? "bg-[#FCFAF6] text-[#161917] shadow-xs dark:bg-surface-elevated dark:text-ink"
                    : "text-[#737772] hover:text-[#161917] dark:text-ink-secondary dark:hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" className="mt-5">
        {activeTab === "strengths" &&
          (strengthCards.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {strengthCards.map((card) => (
                <div
                  key={card.title}
                  className="flex items-start gap-3 rounded-xl border border-[#E8E1D5] bg-[#FAF8F5] p-4 dark:border-border-paper dark:bg-bg/60"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EBF4F1] text-xs font-semibold text-[#134E43] dark:bg-deep-green/15 dark:text-deep-green"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#161917] dark:text-ink">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#737772] dark:text-ink-secondary">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#737772] dark:border-border-paper dark:bg-bg/50 dark:text-ink-secondary">
              Recurring speaking strengths will appear here once you complete an
              evaluated session.
            </p>
          ))}

        {activeTab === "improve" &&
          (improveCards.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {improveCards.map((card) => (
                <div
                  key={card.title}
                  className="flex items-start gap-3 rounded-xl border border-[#E8E1D5] bg-[#FAF8F5] p-4 dark:border-border-paper dark:bg-bg/60"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7EDE2] text-xs font-semibold text-[#A15C25] dark:bg-terracotta/15 dark:text-terracotta"
                    aria-hidden="true"
                  >
                    !
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#161917] dark:text-ink">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#737772] dark:text-ink-secondary">
                      {card.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#737772] dark:border-border-paper dark:bg-bg/50 dark:text-ink-secondary">
              Focused improvement areas appear after your speaking evaluations.
            </p>
          ))}

        {activeTab === "topic" &&
          (categoryBreakdown.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {categoryBreakdown.map((item) => {
                const cat = practiceService.getCategoryById(item.category);
                return (
                  <div
                    key={item.category}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E1D5] bg-[#FAF8F5] p-4 dark:border-border-paper dark:bg-bg/60"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#161917] dark:text-ink">
                        {cat.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#737772] dark:text-ink-secondary">
                        {item.sessionCount}{" "}
                        {item.sessionCount === 1 ? "session" : "sessions"}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#EBF4F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#134E43] dark:bg-deep-green/15 dark:text-deep-green">
                      {item.averageOverallScore}/100
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#737772] dark:border-border-paper dark:bg-bg/50 dark:text-ink-secondary">
              Topic averages appear once you complete at least one evaluated
              session.
            </p>
          ))}

        {activeTab === "difficulty" &&
          (difficultyBreakdown.length > 0 ? (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              {difficultyBreakdown.map((item) => (
                <div
                  key={item.difficulty}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E1D5] bg-[#FAF8F5] p-4 dark:border-border-paper dark:bg-bg/60"
                >
                  <div>
                    <p className="text-sm font-semibold capitalize text-[#161917] dark:text-ink">
                      {item.difficulty}
                    </p>
                    <p className="mt-0.5 text-xs text-[#737772] dark:text-ink-secondary">
                      {item.sessionCount}{" "}
                      {item.sessionCount === 1 ? "session" : "sessions"}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#EBF4F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#134E43] dark:bg-deep-green/15 dark:text-deep-green">
                    {item.averageOverallScore}/100
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#E8E1D5] bg-[#FAF8F5] px-4 py-6 text-center text-sm text-[#737772] dark:border-border-paper dark:bg-bg/50 dark:text-ink-secondary">
              Difficulty breakdown appears once you complete sessions with a
              selected level.
            </p>
          ))}
      </div>
    </section>
  );
}

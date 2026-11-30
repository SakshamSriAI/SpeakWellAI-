"use client";

import type {
  ProgressRecentActivityItem,
  ProgressTrendPoint,
} from "@/types/practice-ui";

interface DailyStreakCardProps {
  currentStreakDays: number;
  bestStreakDays: number;
  scoreTrend: ProgressTrendPoint[];
  recentActivity: ProgressRecentActivityItem[];
}

const WEEK_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DailyStreakCard({
  currentStreakDays,
  bestStreakDays,
  scoreTrend,
  recentActivity,
}: DailyStreakCardProps) {
  const activeDates = new Set<string>();
  for (const point of scoreTrend) {
    if (point.localDate) {
      activeDates.add(point.localDate);
    }
  }
  for (const item of recentActivity) {
    if (item.status === "completed") {
      const d = new Date(item.completedAt ?? item.startedAt);
      if (!Number.isNaN(d.getTime())) {
        activeDates.add(toLocalDateKey(d));
      }
    }
  }

  // Build Monday -> Sunday of the current week
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const jsDay = today.getDay(); // 0=Sun..6=Sat
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(today.getDate() + mondayOffset);

  const weekDays = WEEK_LABELS.map((label, index) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + index);
    const key = toLocalDateKey(d);
    return {
      label,
      key,
      isToday: key === todayKey,
      isCompleted: activeDates.has(key),
      isFuture: d.getTime() > today.getTime() && key !== todayKey,
    };
  });

  const practisedToday = activeDates.has(todayKey);

  return (
    <section
      aria-label="Daily streak"
      className="flex flex-col justify-between rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 shadow-xs dark:border-border-paper dark:bg-surface-elevated"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#737772] uppercase dark:text-ink-secondary">
            DAILY STREAK
          </span>
          <span
            className="text-sm text-[#A15C25] dark:text-terracotta"
            aria-hidden="true"
          >
            🔥
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-display text-3xl font-semibold text-[#161917] tabular-nums dark:text-ink">
            {currentStreakDays}
          </span>
          <span className="text-sm text-[#737772] dark:text-ink-secondary">
            {currentStreakDays === 1 ? "day active" : "days active"}
          </span>
        </div>

        <div
          className="mt-5 grid grid-cols-7 gap-1.5 text-center"
          aria-label="Weekly speaking activity"
        >
          {weekDays.map((day) => (
            <div key={day.key} className="flex flex-col items-center gap-1.5">
              <span className="font-mono text-[10px] text-[#737772] dark:text-ink-secondary">
                {day.label}
              </span>
              <span
                title={
                  day.isCompleted
                    ? `${day.key}: Practised`
                    : day.isToday
                      ? `${day.key}: Today`
                      : day.key
                }
                className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                  day.isCompleted
                    ? "bg-[#134E43] text-[#F3EBDD] dark:bg-deep-green dark:text-[#292720]"
                    : day.isToday
                      ? "border-2 border-[#134E43] bg-[#EBF4F1] text-[#134E43] dark:border-deep-green dark:bg-deep-green/15 dark:text-deep-green"
                      : day.isFuture
                        ? "bg-[#EFE9DD]/70 text-[#737772]/40 dark:bg-surface/40 dark:text-ink-secondary/40"
                        : "bg-[#EFE9DD] text-[#737772] dark:bg-surface dark:text-ink-secondary"
                }`}
              >
                {day.isCompleted ? "✓" : day.isToday ? "•" : ""}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-[#E8E1D5] pt-3.5 font-mono text-[11px] dark:border-border-paper">
        <span className="text-[#737772] uppercase dark:text-ink-secondary">
          BEST: {bestStreakDays} {bestStreakDays === 1 ? "DAY" : "DAYS"}
        </span>
        <span className="font-medium text-[#134E43] dark:text-deep-green">
          {practisedToday ? "Practised today" : "Keep going today"}
        </span>
      </div>
    </section>
  );
}

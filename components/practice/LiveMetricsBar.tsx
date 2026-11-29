"use client";

import type { LiveSpeakingMetricsSnapshot } from "@/lib/services/live-speaking-metrics.service";

interface LiveMetricsBarProps {
  metrics: LiveSpeakingMetricsSnapshot;
  isRecording: boolean;
}

const PACE_BADGE_CLASSES: Record<
  NonNullable<LiveSpeakingMetricsSnapshot["pace"]>,
  string
> = {
  Slow: "text-olive",
  Natural: "text-deep-green",
  Fast: "text-terracotta",
};

export function LiveMetricsBar({ metrics, isRecording }: LiveMetricsBarProps) {
  const fillerPreview =
    metrics.detectedFillers.length > 0
      ? metrics.detectedFillers
          .slice(0, 3)
          .map((f) => (f.count > 1 ? `${f.word} ×${f.count}` : f.word))
          .join(", ")
      : "None detected";

  return (
    <section
      aria-label="Live speaking metrics"
      className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
    >
      <div className="rounded-xl border border-border-paper bg-bg/70 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-1">
          <span className="font-mono text-[10px] tracking-[0.12em] text-ink-muted uppercase">
            Speed
          </span>
          {metrics.wpm !== null && metrics.isWpmEstimate && (
            <span className="font-mono text-[9px] text-ink-muted uppercase">
              Est.
            </span>
          )}
        </div>
        <p
          data-testid="live-metric-wpm"
          className="mt-1 font-display text-lg font-semibold tabular-nums text-ink"
        >
          {metrics.wpm !== null ? `${metrics.wpm} WPM` : "—"}
        </p>
      </div>

      <div className="rounded-xl border border-border-paper bg-bg/70 px-3.5 py-2.5">
        <span className="font-mono text-[10px] tracking-[0.12em] text-ink-muted uppercase">
          Pace
        </span>
        <p
          data-testid="live-metric-pace"
          className={`mt-1 font-display text-lg font-semibold ${
            metrics.pace ? PACE_BADGE_CLASSES[metrics.pace] : "text-ink-muted"
          }`}
        >
          {metrics.pace ?? (isRecording ? "Listening" : "—")}
        </p>
      </div>

      <div className="rounded-xl border border-border-paper bg-bg/70 px-3.5 py-2.5">
        <span className="font-mono text-[10px] tracking-[0.12em] text-ink-muted uppercase">
          Fillers
        </span>
        <div className="mt-1 flex items-baseline gap-2">
          <span
            data-testid="live-metric-fillers"
            className={`font-display text-lg font-semibold tabular-nums ${
              metrics.fillerCount > 0 ? "text-terracotta" : "text-ink"
            }`}
          >
            {metrics.fillerCount}
          </span>
          <span className="truncate text-[11px] text-ink-muted" title={fillerPreview}>
            {fillerPreview}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-border-paper bg-bg/70 px-3.5 py-2.5">
        <span className="font-mono text-[10px] tracking-[0.12em] text-ink-muted uppercase">
          Long Pauses
        </span>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span
            data-testid="live-metric-pauses"
            className="font-display text-lg font-semibold tabular-nums text-ink"
          >
            {metrics.longPauseCount}
          </span>
          <span className="font-mono text-[10px] text-ink-muted">≥ 1s</span>
        </div>
      </div>
    </section>
  );
}

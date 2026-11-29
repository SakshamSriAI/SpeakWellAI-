import type { LiveInsightsSummary } from "@/types/practice-ui";

interface LiveInsightsSectionProps {
  liveInsights: LiveInsightsSummary | null | undefined;
  durationSeconds?: number | null;
}

export function LiveInsightsSection({
  liveInsights,
  durationSeconds,
}: LiveInsightsSectionProps) {
  if (!liveInsights || liveInsights.availability === "unavailable") {
    return (
      <section
        aria-label="Your speaking insights"
        className="mt-8 rounded-2xl border border-border-paper bg-surface-elevated p-6"
      >
        <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
          YOUR SPEAKING INSIGHTS
        </p>
        <p className="mt-2 text-sm text-ink-secondary">
          Live delivery metrics were not captured for this attempt (for example,
          local-only recording or an earlier session). Your transcript and Gemini
          feedback remain complete above.
        </p>
      </section>
    );
  }

  const fillerText =
    liveInsights.fillerBreakdown.length > 0
      ? liveInsights.fillerBreakdown
          .map((item) => `${item.word} (${item.count})`)
          .join(", ")
      : "None detected";

  const firstEventMs = liveInsights.coachingEvents[0]?.timestampMs ?? 0;

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
      {/* Your Speaking Insights */}
      <section
        aria-label="Your speaking insights"
        data-testid="feedback-speaking-insights"
        className="rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-7 lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-paper/80 pb-3.5">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              DELIVERY EVIDENCE
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-ink">
              Your Speaking Insights
            </h2>
          </div>
          {liveInsights.isWpmEstimate && liveInsights.estimatedWpm !== null && (
            <span className="rounded-full border border-border-paper bg-bg px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
              Estimated pace
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border-paper/80 bg-bg p-3.5">
            <span className="font-mono text-[10px] text-ink-muted uppercase">
              Speaking Speed
            </span>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
              {liveInsights.estimatedWpm !== null
                ? `${liveInsights.estimatedWpm} WPM`
                : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border-paper/80 bg-bg p-3.5">
            <span className="font-mono text-[10px] text-ink-muted uppercase">
              Pace
            </span>
            <p className="mt-1 font-display text-xl font-semibold text-deep-green">
              {liveInsights.pace ?? "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border-paper/80 bg-bg p-3.5">
            <span className="font-mono text-[10px] text-ink-muted uppercase">
              Filler Words
            </span>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
              {liveInsights.fillerCount !== null ? liveInsights.fillerCount : "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border-paper/80 bg-bg p-3.5">
            <span className="font-mono text-[10px] text-ink-muted uppercase">
              Long Pauses
            </span>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums text-ink">
              {liveInsights.longPauseCount !== null
                ? liveInsights.longPauseCount
                : "—"}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <span>
            <strong className="font-medium text-ink">Fillers:</strong> {fillerText}
          </span>
          <span>
            <strong className="font-medium text-ink">Finalized words:</strong>{" "}
            {liveInsights.wordCount}
            {durationSeconds ? ` · ${durationSeconds}s` : ""}
          </span>
        </div>
      </section>

      {/* What Happened During Your Practice */}
      <section
        aria-label="What happened during your practice"
        data-testid="feedback-practice-timeline"
        className="rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-7 lg:col-span-5"
      >
        <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
          SESSION TIMELINE
        </p>
        <h2 className="mt-1 font-display text-xl font-semibold text-ink">
          What Happened During Your Practice
        </h2>

        <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
          {liveInsights.coachingEvents.length > 0 ? (
            liveInsights.coachingEvents.map((evt, idx) => {
              const offsetSec =
                firstEventMs > 0
                  ? Math.max(0, Math.round((evt.timestampMs - firstEventMs) / 1000))
                  : 0;
              return (
                <li
                  key={`${evt.triggerReason}-${idx}`}
                  className="rounded-xl border border-border-paper/80 bg-bg px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[10px] font-medium uppercase ${
                        evt.tone === "positive" ? "text-deep-green" : "text-olive"
                      }`}
                    >
                      {evt.title}
                    </span>
                    {idx > 0 && offsetSec > 0 && (
                      <span className="font-mono text-[10px] text-ink-muted">
                        +{offsetSec}s
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-ink">{evt.message}</p>
                </li>
              );
            })
          ) : (
            <li className="rounded-xl border border-border-paper/80 bg-bg px-3.5 py-3 text-ink-secondary">
              Your speaking delivery stayed steady without needing mid-session
              coaching prompts.
            </li>
          )}
          <li className="rounded-xl border border-border-paper/80 bg-bg/70 px-3.5 py-2.5 text-xs text-ink-muted">
            Final measured delivery:{" "}
            {liveInsights.estimatedWpm !== null
              ? `${liveInsights.estimatedWpm} WPM (${liveInsights.pace})`
              : `${liveInsights.wordCount} words`}
            {liveInsights.fillerCount !== null
              ? ` · ${liveInsights.fillerCount} fillers`
              : ""}
            {liveInsights.longPauseCount !== null
              ? ` · ${liveInsights.longPauseCount} long pauses`
              : ""}
            .
          </li>
        </ul>
      </section>
    </div>
  );
}

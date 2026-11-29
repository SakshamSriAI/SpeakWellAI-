import type { AttemptComparisonData } from "@/types/practice-ui";

interface AttemptComparisonProps {
  comparison: AttemptComparisonData;
}

export function AttemptComparison({ comparison }: AttemptComparisonProps) {
  const { first, second, improvementSummary, isDemoData } = comparison;

  if (!second) {
    return null;
  }

  return (
    <section
      className="mt-8 rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_18px_40px_-20px_var(--paper-shadow)] sm:p-8"
      aria-label="First attempt versus second attempt comparison"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-paper/80 pb-4">
        <div>
          <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-deep-green uppercase">
            {isDemoData
              ? "ATTEMPT COMPARISON · ILLUSTRATIVE DEMO DATA"
              : "ATTEMPT COMPARISON"}
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
            Attempt {first.attemptNumber} vs. attempt {second.attemptNumber}
          </h2>
        </div>

        <span className="rounded-full border border-border-paper bg-bg px-3 py-1 font-mono text-[11px] text-ink-secondary">
          {isDemoData ? "SAMPLE COMPARISON" : "SAVED SESSION ATTEMPTS"}
        </span>
      </div>

      {/* Side-by-Side Metrics */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {[first, second].map((item, idx) => {
          const isSecond = idx === 1;
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-5 ${
                isSecond
                  ? "border-deep-green/35 bg-bg"
                  : "border-border-paper/80 bg-bg/90"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-xs font-medium uppercase ${
                    isSecond ? "text-deep-green" : "text-terracotta"
                  }`}
                >
                  0{item.attemptNumber} · ATTEMPT {item.attemptNumber}
                  {isDemoData ? " (DEMO)" : ""}
                </span>
                {item.speakingPaceLabel && (
                  <span className="font-mono text-[11px] text-ink-secondary">
                    {item.speakingPaceLabel}
                  </span>
                )}
              </div>

              {item.scores ? (
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-border-paper/70 bg-surface-elevated p-3">
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      OVERALL
                    </span>
                    <p
                      className={`mt-1 font-display text-2xl font-semibold ${
                        isSecond ? "text-deep-green" : "text-terracotta"
                      }`}
                    >
                      {item.scores.overall}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border-paper/70 bg-surface-elevated p-3">
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      CLARITY
                    </span>
                    <p className="mt-1 font-display text-2xl font-semibold text-ink">
                      {item.scores.clarity}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border-paper/70 bg-surface-elevated p-3">
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      FLUENCY
                    </span>
                    <p className="mt-1 font-display text-2xl font-semibold text-ink">
                      {item.scores.fluency}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-border-paper/70 bg-surface-elevated p-3">
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      FILLER WORDS
                    </span>
                    <p
                      className={`mt-1 font-display text-2xl font-semibold ${
                        isSecond ? "text-deep-green" : "text-terracotta"
                      }`}
                    >
                      {item.fillerCount !== null
                        ? String(item.fillerCount).padStart(2, "0")
                        : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border-paper/70 bg-surface-elevated p-3">
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      PAUSES
                    </span>
                    <p className="mt-1 text-xs font-medium text-ink">
                      {item.pauseSummary ?? "Not measured"}
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-4 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                {item.clarityFeedback}
              </p>

              {item.liveInsights &&
                item.liveInsights.availability !== "unavailable" && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border-paper/60 pt-3 font-mono text-[11px] text-ink-secondary">
                    {item.liveInsights.estimatedWpm !== null && (
                      <span className="rounded-full border border-border-paper bg-surface-elevated px-2.5 py-0.5">
                        {item.liveInsights.estimatedWpm} WPM
                      </span>
                    )}
                    {item.liveInsights.fillerCount !== null && (
                      <span className="rounded-full border border-border-paper bg-surface-elevated px-2.5 py-0.5">
                        {item.liveInsights.fillerCount} fillers
                      </span>
                    )}
                    {item.liveInsights.longPauseCount !== null && (
                      <span className="rounded-full border border-border-paper bg-surface-elevated px-2.5 py-0.5">
                        {item.liveInsights.longPauseCount} long pauses
                      </span>
                    )}
                  </div>
                )}
            </div>
          );
        })}
      </div>

      {first.liveInsights &&
        second.liveInsights &&
        first.liveInsights.availability !== "unavailable" &&
        second.liveInsights.availability !== "unavailable" &&
        first.liveInsights.wordCount >= 5 &&
        second.liveInsights.wordCount >= 5 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border-paper bg-bg/70 px-4 py-3 text-xs text-ink-secondary">
            <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-deep-green uppercase">
              DELIVERY CHANGE:
            </span>
            {first.liveInsights.estimatedWpm !== null &&
              second.liveInsights.estimatedWpm !== null && (
                <span>
                  Speed{" "}
                  {second.liveInsights.estimatedWpm -
                    first.liveInsights.estimatedWpm >=
                  0
                    ? `+${
                        second.liveInsights.estimatedWpm -
                        first.liveInsights.estimatedWpm
                      }`
                    : second.liveInsights.estimatedWpm -
                      first.liveInsights.estimatedWpm}{" "}
                  WPM
                </span>
              )}
            {first.liveInsights.fillerCount !== null &&
              second.liveInsights.fillerCount !== null && (
                <span>
                  · Fillers{" "}
                  {second.liveInsights.fillerCount -
                    first.liveInsights.fillerCount >
                  0
                    ? `+${
                        second.liveInsights.fillerCount -
                        first.liveInsights.fillerCount
                      }`
                    : second.liveInsights.fillerCount -
                      first.liveInsights.fillerCount}
                </span>
              )}
            {first.liveInsights.longPauseCount !== null &&
              second.liveInsights.longPauseCount !== null && (
                <span>
                  · Long pauses{" "}
                  {second.liveInsights.longPauseCount -
                    first.liveInsights.longPauseCount >
                  0
                    ? `+${
                        second.liveInsights.longPauseCount -
                        first.liveInsights.longPauseCount
                      }`
                    : second.liveInsights.longPauseCount -
                      first.liveInsights.longPauseCount}
                </span>
              )}
          </div>
        )}

      {improvementSummary && (
        <div className="mt-5 rounded-xl border border-olive/40 bg-olive/10 p-4">
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
            {isDemoData ? "DEMO IMPROVEMENT SUMMARY" : "COMPARISON SUMMARY"}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink">
            {improvementSummary}
          </p>
        </div>
      )}
    </section>
  );
}

"use client";

import type { UnifiedCoachingHint } from "@/lib/services/semantic-coaching.service";

interface ContextualCoachingCardProps {
  hint: UnifiedCoachingHint | null;
}

export function ContextualCoachingCard({ hint }: ContextualCoachingCardProps) {
  if (!hint) {
    return null;
  }

  const isPositive = hint.tone === "positive";
  const isContent = hint.source === "content";

  const containerClasses = isPositive
    ? "border-deep-green/35 bg-deep-green/8"
    : isContent
      ? "border-terracotta/30 bg-surface/75"
      : "border-olive/35 bg-surface/65";

  const badgeClasses = isPositive
    ? "text-deep-green"
    : isContent
      ? "text-terracotta"
      : "text-olive";

  return (
    <aside
      aria-label="Live speaking coach hint"
      role="status"
      aria-live="polite"
      data-testid="contextual-coaching-card"
      data-coaching-source={hint.source}
      className={`mt-3 rounded-xl border px-4 py-3 transition-opacity duration-300 motion-reduce:transition-none ${containerClasses}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`font-mono text-[10px] font-medium tracking-[0.14em] uppercase ${badgeClasses}`}
        >
          {hint.badgeLabel}
        </span>
        {!isContent && hint.reason && (
          <span className="text-[11px] text-ink-muted">{hint.reason}</span>
        )}
      </div>
      {isContent && hint.title && (
        <p className="mt-1 text-xs font-semibold text-ink sm:text-sm">
          {hint.title}
        </p>
      )}
      <p
        className={`${
          isContent && hint.title ? "mt-0.5" : "mt-1"
        } text-xs leading-relaxed text-ink sm:text-sm`}
      >
        {hint.message}
      </p>
      {isContent && hint.reason && (
        <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">
          Why this tip: {hint.reason}
        </p>
      )}
    </aside>
  );
}

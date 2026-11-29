"use client";

import type { CoachingEvent } from "@/lib/services/contextual-coaching.service";

interface ContextualCoachingCardProps {
  hint: CoachingEvent | null;
}

export function ContextualCoachingCard({ hint }: ContextualCoachingCardProps) {
  if (!hint) {
    return null;
  }

  const isPositive = hint.tone === "positive";

  return (
    <aside
      aria-label="Live speaking coach hint"
      role="status"
      aria-live="polite"
      data-testid="contextual-coaching-card"
      className={`mt-3 rounded-xl border px-4 py-3 transition-opacity duration-300 motion-reduce:transition-none ${
        isPositive
          ? "border-deep-green/35 bg-deep-green/8"
          : "border-olive/35 bg-surface/65"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-mono text-[10px] font-medium tracking-[0.14em] uppercase ${
            isPositive ? "text-deep-green" : "text-olive"
          }`}
        >
          {hint.title}
        </span>
        {hint.supportingExplanation && (
          <span className="text-[11px] text-ink-muted">
            {hint.supportingExplanation}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink sm:text-sm">
        {hint.message}
      </p>
    </aside>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AudioWaveform } from "./AudioWaveform";

const STAGES = [
  "Listening to your response.",
  "Understanding your words.",
  "Preparing your feedback.",
];

interface AnalysisLoadingProps {
  isMockMode: boolean;
  onComplete?: () => void;
}

export function AnalysisLoading({ isMockMode, onComplete }: AnalysisLoadingProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStageIndex(1), 900);
    const t2 = window.setTimeout(() => setStageIndex(2), 1900);
    let t3: number | undefined;
    if (isMockMode && onComplete) {
      t3 = window.setTimeout(() => onComplete(), 2750);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      if (t3 !== undefined) window.clearTimeout(t3);
    };
  }, [isMockMode, onComplete]);

  return (
    <div
      className="mx-auto max-w-xl rounded-2xl border border-border-paper bg-surface-elevated p-8 text-center shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-12"
      role="status"
      aria-live="polite"
    >
      <span className="inline-block rounded-full border border-olive/40 bg-olive/12 px-3 py-1 font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
        {isMockMode ? "DEMO MODE · LOCAL PREVIEW" : "TRANSCRIBING & EVALUATING"}
      </span>

      <div className="my-6">
        <AudioWaveform active label="Processing voice response" />
      </div>

      <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {STAGES[stageIndex]}
      </h2>

      <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
        {isMockMode
          ? "Loading your illustrative feedback view. Your local recording stays in your browser."
          : "Transcribing your speech and preparing thoughtful feedback—this usually takes a few seconds."}
      </p>

      {/* Stage Dots */}
      <div className="mt-6 flex items-center justify-center gap-2" aria-hidden="true">
        {STAGES.map((stage, idx) => (
          <span
            key={stage}
            className={`h-2 rounded-full transition-all duration-300 ${
              idx <= stageIndex ? "w-7 bg-deep-green" : "w-2 bg-border-paper"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

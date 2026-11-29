"use client";

import type { RecordingState } from "@/types/practice-ui";

interface RecordingControlsProps {
  state: RecordingState;
  isMockMode: boolean;
  hasPendingEvaluation?: boolean;
  onStart: () => void;
  onStop: () => void;
  onDiscard: () => void;
  onSubmit: () => void;
}

export function RecordingControls({
  state,
  isMockMode,
  hasPendingEvaluation = false,
  onStart,
  onStop,
  onDiscard,
  onSubmit,
}: RecordingControlsProps) {
  if (state === "requesting-permission") {
    return (
      <div className="flex flex-col items-center gap-3 py-2">
        <button
          type="button"
          disabled
          className="inline-flex items-center gap-2.5 rounded-full bg-surface px-6 py-3.5 text-sm font-medium text-ink-secondary opacity-80"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-olive animate-pulse" aria-hidden="true" />
          <span>Waiting for microphone permission...</span>
        </button>
      </div>
    );
  }

  if (state === "recording") {
    return (
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center justify-center gap-2.5 rounded-full bg-terracotta px-7 py-3.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-sm transition-all duration-200 hover:opacity-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
        >
          <span className="h-3 w-3 rounded-xs bg-current" aria-hidden="true" />
          <span>Stop Recording</span>
        </button>
      </div>
    );
  }

  if (state === "recorded") {
    return (
      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={onDiscard}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border-paper bg-bg px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          Discard &amp; Record Again
        </button>

        <button
          type="button"
          onClick={onSubmit}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-all duration-200 hover:opacity-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          <span>
            {isMockMode
              ? "Continue to Demo Feedback"
              : hasPendingEvaluation
                ? "Retry Evaluation"
                : "Submit & Get Feedback"}
          </span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  }

  if (state === "permission-denied" || state === "unsupported" || state === "error") {
    return (
      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        {state !== "unsupported" && (
          <button
            type="button"
            onClick={onStart}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-border-paper bg-bg px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            Try Microphone Again
          </button>
        )}

        {isMockMode && (
          <button
            type="button"
            onClick={onSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-opacity hover:opacity-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            <span>Preview Demo Feedback</span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onStart}
      className="inline-flex items-center justify-center gap-2.5 rounded-full bg-deep-green px-7 py-3.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
    >
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" x2="12" y1="19" y2="22" />
      </svg>
      <span>Start Speaking</span>
    </button>
  );
}

"use client";

import type { DeepgramStreamingState } from "@/lib/services/deepgram-streaming.service";

interface LiveTranscriptPanelProps {
  streamingState: DeepgramStreamingState;
  finalTranscript: string;
  partialTranscript: string;
  streamingNotice: string | null;
  isRecording: boolean;
}

const STATE_BADGE_MAP: Record<
  DeepgramStreamingState,
  { label: string; className: string; showDot?: boolean }
> = {
  idle: {
    label: "Ready",
    className: "border-border-paper bg-surface text-ink-muted",
  },
  connecting: {
    label: "Connecting",
    className: "border-olive/40 bg-olive/12 text-olive",
  },
  live: {
    label: "Live",
    className: "border-deep-green/40 bg-deep-green/12 text-deep-green",
    showDot: true,
  },
  reconnecting: {
    label: "Reconnecting",
    className: "border-terracotta/40 bg-terracotta/12 text-terracotta",
  },
  disconnected: {
    label: "Disconnected",
    className: "border-border-paper bg-surface text-ink-secondary",
  },
  error: {
    label: "Local only",
    className: "border-terracotta/40 bg-terracotta/12 text-terracotta",
  },
};

export function LiveTranscriptPanel({
  streamingState,
  finalTranscript,
  partialTranscript,
  streamingNotice,
  isRecording,
}: LiveTranscriptPanelProps) {
  const badge = STATE_BADGE_MAP[streamingState];
  const hasTranscript =
    finalTranscript.trim().length > 0 || partialTranscript.trim().length > 0;

  return (
    <section
      aria-label="Live transcript"
      className="mt-5 overflow-hidden rounded-xl border border-border-paper bg-bg/80 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
          LIVE TRANSCRIPT
        </span>
        <span
          data-testid="streaming-status-badge"
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium ${badge.className}`}
        >
          {badge.showDot && (
            <span
              className="h-1.5 w-1.5 rounded-full bg-deep-green animate-pulse"
              aria-hidden="true"
            />
          )}
          {badge.label}
        </span>
      </div>

      <div
        className="mt-3 min-h-[68px] text-sm leading-relaxed break-words"
        aria-live="polite"
      >
        {hasTranscript ? (
          <p>
            {finalTranscript && (
              <span className="text-ink">{finalTranscript}</span>
            )}
            {finalTranscript && partialTranscript && " "}
            {partialTranscript && (
              <span className="italic text-ink-secondary">
                {partialTranscript}
              </span>
            )}
          </p>
        ) : (
          <p className="text-ink-muted">
            {isRecording
              ? "Listening… speak naturally and your words will appear here in real time."
              : "Start recording to see your live transcript appear here."}
          </p>
        )}
      </div>

      {streamingNotice && (
        <p className="mt-2.5 border-t border-border-paper/60 pt-2 text-xs text-terracotta">
          {streamingNotice}
        </p>
      )}
    </section>
  );
}

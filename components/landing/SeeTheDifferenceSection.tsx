"use client";

import { useState } from "react";
import { Reveal } from "./Reveal";

type AttemptKey = "first" | "second";

export function SeeTheDifferenceSection() {
  const [activeAttempt, setActiveAttempt] = useState<AttemptKey>("first");

  const isFirst = activeAttempt === "first";

  return (
    <section
      id="see-the-difference"
      className="relative border-b border-border-paper/70 bg-bg-secondary/45 py-18 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <Reveal>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5">
                <span className="font-mono text-xs font-medium tracking-[0.18em] text-deep-green uppercase">
                  04 / SEE THE DIFFERENCE
                </span>
                <span className="h-px w-8 bg-border-paper" aria-hidden="true" />
              </div>

              <h2 className="mt-4 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
                Your first attempt is just the beginning.
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p className="text-base leading-relaxed text-ink-secondary sm:text-[17px]">
                Practise once. Learn what can improve. Speak again with more confidence.
              </p>
            </div>
          </div>
        </Reveal>

        {/* Interactive Editorial Comparison Folio */}
        <Reveal delayMs={60}>
          <div className="mt-12 rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:mt-14 sm:p-8 lg:p-10">
            {/* Top Bar: Interactive Attempt Toggle + Demonstration Label */}
            <div className="flex flex-col gap-4 border-b border-border-paper pb-6 sm:flex-row sm:items-center sm:justify-between">
              <div
                className="inline-flex w-full rounded-full border border-border-paper bg-bg p-1 sm:w-auto"
                role="tablist"
                aria-label="Compare first and second speaking attempts"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isFirst}
                  onClick={() => setActiveAttempt("first")}
                  className={`flex-1 rounded-full px-4 py-2 font-mono text-xs font-medium transition-all duration-200 sm:flex-initial cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                    isFirst
                      ? "bg-terracotta text-[#F3EBDD] dark:text-[#292720] shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  01 · First Attempt
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isFirst}
                  onClick={() => setActiveAttempt("second")}
                  className={`flex-1 rounded-full px-4 py-2 font-mono text-xs font-medium transition-all duration-200 sm:flex-initial cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                    !isFirst
                      ? "bg-deep-green text-[#F3EBDD] dark:text-[#292720] shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  02 · Second Attempt
                </button>
              </div>

              <div className="flex items-center gap-3 font-mono text-[11px] text-ink-secondary">
                <span className="rounded border border-border-paper bg-bg px-2.5 py-1">
                  DEMONSTRATION DATA
                </span>
                <span className="hidden sm:inline">Prompt: &ldquo;Tell me about your team role.&rdquo;</span>
              </div>
            </div>

            {/* Visual Progress Indicator */}
            <div className="mt-6 flex flex-col gap-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-ink-secondary uppercase tracking-wider">
                  FLOW PROGRESSION (ILLUSTRATIVE)
                </span>
                <span className={isFirst ? "text-terracotta font-medium" : "text-deep-green font-medium"}>
                  {isFirst ? "Attempt 1 of 2 · Unedited draft" : "Attempt 2 of 2 · Clearer delivery"}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                    isFirst ? "w-1/2 bg-terracotta" : "w-full bg-deep-green"
                  }`}
                />
              </div>
            </div>

            {/* Main Interactive Editorial Spread */}
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Transcript Area */}
              <div className="lg:col-span-7">
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-[11px] font-medium tracking-[0.16em] uppercase ${
                      isFirst ? "text-terracotta" : "text-deep-green"
                    }`}
                  >
                    {isFirst ? "FIRST ATTEMPT · SAMPLE TRANSCRIPT" : "SECOND ATTEMPT · SAMPLE TRANSCRIPT"}
                  </span>
                  <span className="font-mono text-[11px] text-ink-secondary">
                    {isFirst ? "00:34" : "00:26"}
                  </span>
                </div>

                <div className="mt-3 min-h-[190px] rounded-xl border border-border-paper bg-bg p-5 transition-colors duration-300 sm:p-6">
                  {isFirst ? (
                    <p className="text-[15px] leading-[1.95] text-ink sm:text-base">
                      &ldquo;So{" "}
                      <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                        actually
                      </mark>{" "}
                      in our final-year project, I was{" "}
                      <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                        like
                      </mark>{" "}
                      handling the backend{" "}
                      <span className="mx-1 inline-flex items-center rounded border border-border-paper bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                        pause · 2.4s
                      </span>{" "}
                      and{" "}
                      <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                        basically
                      </mark>{" "}
                      when tests failed, I had to{" "}
                      <span className="mx-1 inline-flex items-center rounded border border-border-paper bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                        pause · 1.9s
                      </span>{" "}
                      <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                        you know
                      </mark>{" "}
                      coordinate with the frontend team to fix the API.&rdquo;
                    </p>
                  ) : (
                    <p className="text-[15px] leading-[1.95] text-ink sm:text-base">
                      &ldquo;In our final-year project, I owned the backend APIs. When integration
                      tests failed before the demo, I{" "}
                      <span className="border-b border-deep-green/50 font-medium text-deep-green">
                        traced the payload mismatch
                      </span>{" "}
                      and paired with the frontend team so we{" "}
                      <span className="border-b border-deep-green/50 font-medium text-deep-green">
                        shipped on schedule
                      </span>
                      .&rdquo;
                    </p>
                  )}
                </div>
              </div>

              {/* Editorial Data Visualisation Column */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                {/* Pace & Flow Visualisation */}
                <div className="rounded-xl border border-border-paper bg-bg-secondary/75 p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] tracking-wider text-ink-secondary uppercase">
                      SAMPLE SPEAKING PACE
                    </span>
                    <span
                      className={`font-mono text-xs font-medium ${
                        isFirst ? "text-terracotta" : "text-deep-green"
                      }`}
                    >
                      {isFirst ? "158 wpm · uneven" : "132 wpm · steady"}
                    </span>
                  </div>

                  {/* Editorial Pace Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between font-mono text-[10px] text-ink-secondary">
                      <span>100 wpm</span>
                      <span>130 wpm</span>
                      <span>170 wpm</span>
                    </div>
                    <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-surface">
                      {/* Comfort zone band */}
                      <div
                        className="absolute inset-y-0 left-[28%] w-[36%] rounded-full bg-olive/25"
                        aria-hidden="true"
                      />
                      {/* Active marker */}
                      <div
                        className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-bg transition-all duration-500 ${
                          isFirst ? "left-[76%] bg-terracotta" : "left-[46%] bg-deep-green"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>

                {/* Illustrative Habit Breakdown */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border-paper bg-bg p-4">
                    <span className="font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                      FILLER WORDS
                    </span>
                    <p
                      className={`mt-1.5 font-display text-3xl font-semibold transition-colors ${
                        isFirst ? "text-terracotta" : "text-deep-green"
                      }`}
                    >
                      {isFirst ? "04" : "00"}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                      {isFirst ? "actually, like, basically..." : "cleared on retry"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border-paper bg-bg p-4">
                    <span className="font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                      LONG PAUSES
                    </span>
                    <p
                      className={`mt-1.5 font-display text-3xl font-semibold transition-colors ${
                        isFirst ? "text-terracotta" : "text-deep-green"
                      }`}
                    >
                      {isFirst ? "02" : "00"}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                      {isFirst ? "2.4s & 1.9s breaks" : "smooth transitions"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Clear Demonstration Data Disclaimer */}
            <p className="mt-6 border-t border-border-paper/80 pt-4 font-mono text-[11px] leading-relaxed text-ink-secondary">
              Note: Transcripts, filler counts, pause timings, and speaking-pace figures above are
              illustrative demonstration data to show how a second attempt can feel clearer—not
              guaranteed or live-measured user results.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

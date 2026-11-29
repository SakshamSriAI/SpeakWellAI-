import { Reveal } from "./Reveal";

const STEP_1_BARS = [16, 28, 22, 42, 34, 52, 26, 46, 56, 32, 40, 24, 38, 18];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden border-b border-border-paper/70 py-18 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <Reveal>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2.5">
                <span className="font-mono text-xs font-medium tracking-[0.18em] text-olive uppercase">
                  02 / HOW IT WORKS
                </span>
                <span className="h-px w-8 bg-border-paper" aria-hidden="true" />
              </div>

              <h2 className="mt-4 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
                Turn your thoughts into confident communication.
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p className="text-base leading-relaxed text-ink-secondary sm:text-[17px]">
                Your improvement starts with something simple: speaking naturally, understanding
                your habits and trying again.
              </p>
            </div>
          </div>
        </Reveal>

        {/* Continuous 3-Step Visual Story */}
        <div className="relative mt-14 space-y-14 sm:mt-18 sm:space-y-20">
          {/* STEP 01 — SPEAK */}
          <Reveal>
            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Oversized Numeral & Copy */}
              <div className="lg:col-span-5">
                <div className="flex items-baseline gap-4">
                  <span
                    className="font-display text-6xl leading-none font-semibold tracking-tighter text-terracotta/30 sm:text-7xl"
                    aria-hidden="true"
                  >
                    01
                  </span>
                  <div>
                    <p className="font-mono text-xs font-medium tracking-[0.18em] text-terracotta uppercase">
                      STEP 01 — SPEAK
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                      Answer in your own words.
                    </h3>
                  </div>
                </div>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Pick an everyday interview, viva, or presentation prompt. Speak as you naturally
                  would—in English, Hindi, or Hinglish—without memorising a script.
                </p>

                <div className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] text-ink-secondary">
                  <span className="h-1.5 w-1.5 rounded-full bg-terracotta" aria-hidden="true" />
                  <span>ILLUSTRATIVE PRACTICE INTERFACE</span>
                </div>
              </div>

              {/* Step 01 Visual: Editorial Practice-Question Panel */}
              <div className="lg:col-span-7">
                <div className="relative rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-[0_18px_40px_-20px_var(--paper-shadow)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-paper/80 pb-3.5">
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium text-terracotta">
                      <span
                        className="h-2 w-2 rounded-full bg-terracotta animate-rec-dot"
                        aria-hidden="true"
                      />
                      REC · 00:18
                    </span>
                    <span className="rounded bg-surface px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                      VIVA PROMPT · ILLUSTRATIVE
                    </span>
                  </div>

                  <p className="mt-5 font-display text-xl leading-snug font-medium text-ink sm:text-2xl">
                    &ldquo;Explain a technical challenge you solved to someone outside your
                    branch.&rdquo;
                  </p>

                  {/* Waveform + Mic Control Bar */}
                  <div className="mt-6 flex flex-col gap-4 rounded-xl border border-border-paper/80 bg-bg-secondary/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3.5">
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-deep-green text-[#F3EBDD] dark:text-[#292720] shadow-sm"
                        aria-label="Illustrative microphone control"
                      >
                        <svg
                          className="h-5 w-5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                          <line x1="12" x2="12" y1="19" y2="22" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-mono text-xs font-medium text-ink">Listening naturally</p>
                        <p className="font-mono text-[11px] text-ink-secondary">
                          English · Hindi · Hinglish
                        </p>
                      </div>
                    </div>

                    {/* Inline SVG Waveform */}
                    <svg
                      viewBox="0 0 220 64"
                      className="h-12 w-full sm:w-52"
                      role="img"
                      aria-label="Illustrative voice waveform during recording"
                    >
                      {STEP_1_BARS.map((height, idx) => (
                        <rect
                          key={idx}
                          x={6 + idx * 15}
                          y={(64 - height) / 2}
                          width="6"
                          height={height}
                          rx="3"
                          className={
                            idx % 3 === 0
                              ? "fill-terracotta animate-wave-bar"
                              : "fill-olive animate-wave-bar"
                          }
                          style={{ animationDelay: `${(idx % 5) * 0.14}s` }}
                        />
                      ))}
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Subtle Editorial Connector */}
          <div className="hidden justify-center lg:flex" aria-hidden="true">
            <svg className="h-10 w-32 text-border-paper" viewBox="0 0 120 40" fill="none">
              <path
                d="M20 2 C 45 24, 75 16, 100 38"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            </svg>
          </div>

          {/* STEP 02 — UNDERSTAND (Staggered Reverse Layout) */}
          <Reveal delayMs={60}>
            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Step 02 Visual: Annotated Transcript Sheet */}
              <div className="order-2 lg:order-1 lg:col-span-7">
                <div className="relative rounded-2xl border border-border-paper bg-bg p-5 shadow-[0_18px_40px_-20px_var(--paper-shadow)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-paper/80 pb-3.5">
                    <span className="font-mono text-[11px] font-medium tracking-wider text-olive uppercase">
                      TRANSCRIPT MARKUP · ILLUSTRATIVE
                    </span>
                    <span className="font-mono text-[11px] text-ink-secondary">
                      SAMPLE HABIT NOTES
                    </span>
                  </div>

                  <p className="mt-5 text-[15px] leading-[1.95] text-ink sm:text-base">
                    &ldquo;Our hostel app was{" "}
                    <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                      actually
                    </mark>{" "}
                    crashing every evening{" "}
                    <span className="mx-1 inline-flex items-center rounded border border-border-paper bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                      pause · 2.1s
                    </span>{" "}
                    because{" "}
                    <span className="border-b-2 border-dashed border-olive pb-0.5">
                      it was, it was
                    </span>{" "}
                    loading every photo at once,{" "}
                    <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                      like
                    </mark>{" "}
                    before scrolling.&rdquo;
                  </p>

                  {/* Overlapping Margin Clarity Card */}
                  <div className="mt-5 rounded-xl border border-olive/40 bg-surface-elevated p-4 sm:ml-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-deep-green uppercase">
                        CLARITY FEEDBACK · ILLUSTRATIVE
                      </span>
                      <span className="font-mono text-[10px] text-ink-secondary">
                        FILLERS · PAUSES · REPETITION
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                      The cause is clear once you reach &ldquo;loading every photo at once.&rdquo;
                      Trimming the mid-sentence pause and repeated phrase keeps the listener with
                      you.
                    </p>
                  </div>
                </div>
              </div>

              {/* Oversized Numeral & Copy */}
              <div className="order-1 lg:order-2 lg:col-span-5">
                <div className="flex items-baseline gap-4">
                  <span
                    className="font-display text-6xl leading-none font-semibold tracking-tighter text-olive/35 sm:text-7xl"
                    aria-hidden="true"
                  >
                    02
                  </span>
                  <div>
                    <p className="font-mono text-xs font-medium tracking-[0.18em] text-olive uppercase">
                      STEP 02 — UNDERSTAND
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                      Discover what affects your delivery.
                    </h3>
                  </div>
                </div>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-base">
                  See gentle, readable notes on filler words, long pauses, and repeated phrases—so
                  you know what to adjust without feeling judged.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Subtle Editorial Connector */}
          <div className="hidden justify-center lg:flex" aria-hidden="true">
            <svg className="h-10 w-32 text-border-paper" viewBox="0 0 120 40" fill="none">
              <path
                d="M100 2 C 75 24, 45 16, 20 38"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            </svg>
          </div>

          {/* STEP 03 — IMPROVE */}
          <Reveal delayMs={80}>
            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Oversized Numeral & Copy */}
              <div className="lg:col-span-5">
                <div className="flex items-baseline gap-4">
                  <span
                    className="font-display text-6xl leading-none font-semibold tracking-tighter text-deep-green/30 sm:text-7xl"
                    aria-hidden="true"
                  >
                    03
                  </span>
                  <div>
                    <p className="font-mono text-xs font-medium tracking-[0.18em] text-deep-green uppercase">
                      STEP 03 — IMPROVE
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                      Try again and feel the difference.
                    </h3>
                  </div>
                </div>

                <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Record the same prompt a second time while the idea is fresh. Keep your tone, drop
                  the clutter, and hear the flow click into place.
                </p>
              </div>

              {/* Step 03 Visual: Before & After Comparison + Progress Indicator */}
              <div className="lg:col-span-7">
                <div className="rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-[0_18px_40px_-20px_var(--paper-shadow)] sm:p-7">
                  {/* Visual Progress Indicator */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-paper/80 pb-4">
                    <div className="flex items-center gap-2.5 font-mono text-[11px]">
                      <span className="rounded-full border border-border-paper bg-bg px-2.5 py-0.5 text-ink-secondary">
                        ATTEMPT 01
                      </span>
                      <span className="text-terracotta" aria-hidden="true">
                        →
                      </span>
                      <span className="rounded-full border border-deep-green/40 bg-deep-green/12 px-2.5 py-0.5 font-medium text-deep-green">
                        ATTEMPT 02
                      </span>
                    </div>
                    <span className="font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                      ILLUSTRATIVE COMPARISON
                    </span>
                  </div>

                  {/* Progress Track */}
                  <div className="mt-4" aria-hidden="true">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                      <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-terracotta via-olive to-deep-green" />
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-border-paper/80 bg-bg/85 p-4">
                      <p className="font-mono text-[10px] tracking-wider text-terracotta uppercase">
                        BEFORE (DRAFT)
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-ink-secondary sm:text-[13px]">
                        &ldquo;Our hostel app was actually crashing... it was, it was loading every
                        photo at once, like before scrolling.&rdquo;
                      </p>
                    </div>

                    <div className="rounded-xl border border-deep-green/35 bg-bg p-4">
                      <p className="font-mono text-[10px] tracking-wider text-deep-green uppercase">
                        AFTER (CLEARER)
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-ink sm:text-[13px]">
                        &ldquo;Our hostel app crashed because it loaded every photo upfront. We
                        switched to lazy-loading images as users scrolled.&rdquo;
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

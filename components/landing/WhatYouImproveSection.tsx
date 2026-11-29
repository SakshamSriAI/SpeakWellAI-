import { Reveal } from "./Reveal";

export function WhatYouImproveSection() {
  return (
    <section className="relative border-b border-border-paper/70 py-18 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <Reveal>
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <span className="font-mono text-xs font-medium tracking-[0.18em] text-terracotta uppercase">
                03 / WHAT YOU CAN IMPROVE
              </span>
              <span className="h-px w-8 bg-border-paper" aria-hidden="true" />
            </div>

            <h2 className="mt-4 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
              Small changes. A stronger way to communicate.
            </h2>
          </div>
        </Reveal>

        {/* Asymmetrical Editorial Layout */}
        <div className="mt-12 grid grid-cols-1 gap-6 lg:mt-14 lg:grid-cols-12 lg:gap-7">
          {/* 1. Filler words (7 cols) */}
          <Reveal className="lg:col-span-7">
            <article className="flex h-full flex-col justify-between rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-[0.16em] text-terracotta uppercase">
                    01 · FILLER WORDS
                  </span>
                  <span className="font-mono text-[11px] text-ink-secondary">WORD HABITS</span>
                </div>

                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">
                  Filler words
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Identify unnecessary fillers such as{" "}
                  <span className="font-medium text-ink">umm</span>,{" "}
                  <span className="font-medium text-ink">actually</span> and{" "}
                  <span className="font-medium text-ink">basically</span>.
                </p>
              </div>

              {/* Specimen snippet */}
              <div className="mt-6 rounded-xl border border-border-paper/80 bg-bg p-4 sm:p-5">
                <p className="text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                  &ldquo;
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    Umm
                  </mark>
                  ,{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    actually
                  </mark>{" "}
                  our sprint demo went well,{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    basically
                  </mark>{" "}
                  because we tested the edge cases early.&rdquo;
                </p>
              </div>
            </article>
          </Reveal>

          {/* 2. Speaking pace (5 cols) */}
          <Reveal delayMs={60} className="lg:col-span-5">
            <article className="flex h-full flex-col justify-between rounded-2xl border border-border-paper bg-bg-secondary/80 p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-[0.16em] text-olive uppercase">
                    02 · RHYTHM
                  </span>
                  <span className="font-mono text-[11px] text-ink-secondary">CADENCE</span>
                </div>

                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">
                  Speaking pace
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Understand whether the delivery is too fast, too slow or inconsistent.
                </p>
              </div>

              {/* Minimal SVG Cadence Ruler */}
              <div className="mt-6 rounded-xl border border-border-paper/80 bg-surface-elevated p-4">
                <div className="flex items-center justify-between font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                  <span>SLOW</span>
                  <span className="text-deep-green font-medium">STEADY</span>
                  <span className="text-terracotta">RUSHED</span>
                </div>
                <svg
                  viewBox="0 0 280 42"
                  className="mt-2 h-9 w-full"
                  role="img"
                  aria-label="Illustrative speaking pace rhythm indicator"
                >
                  <line
                    x1="6"
                    y1="21"
                    x2="274"
                    y2="21"
                    stroke="currentColor"
                    className="text-border-paper"
                    strokeWidth="1.5"
                  />
                  {[18, 36, 54, 84, 108, 132, 156, 180, 212, 224, 236, 248, 260].map((x, idx) => (
                    <rect
                      key={x}
                      x={x}
                      y={idx >= 9 ? 9 : idx >= 3 ? 12 : 15}
                      width="4"
                      height={idx >= 9 ? 24 : idx >= 3 ? 18 : 12}
                      rx="2"
                      className={
                        idx >= 9 ? "fill-terracotta" : idx >= 3 ? "fill-deep-green" : "fill-olive"
                      }
                    />
                  ))}
                </svg>
              </div>
            </article>
          </Reveal>

          {/* 3. Pauses and flow (5 cols) */}
          <Reveal delayMs={80} className="lg:col-span-5">
            <article className="flex h-full flex-col justify-between rounded-2xl border border-border-paper bg-bg p-6 sm:p-8">
              <div>
                <span className="font-mono text-xs font-medium tracking-[0.16em] text-olive uppercase">
                  03 · CONTINUITY
                </span>
                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">
                  Pauses and flow
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Notice long pauses and unfinished thoughts.
                </p>
              </div>

              {/* Marginalia flow snippet */}
              <div className="mt-6 border-l-2 border-terracotta/60 pl-4">
                <p className="text-sm leading-relaxed text-ink-secondary">
                  &ldquo;When the mentor asked about scale, I started explaining{" "}
                  <span className="font-mono text-xs text-terracotta">[2.2s pause]</span> and
                  jumped straight to deployment...&rdquo;
                </p>
                <p className="mt-2 font-mono text-[11px] text-olive">
                  Note: complete the &ldquo;why&rdquo; before moving on.
                </p>
              </div>
            </article>
          </Reveal>

          {/* 4. Clarity (7 cols) */}
          <Reveal delayMs={100} className="lg:col-span-7">
            <article className="flex h-full flex-col justify-between rounded-2xl border border-border-paper bg-surface/55 p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium tracking-[0.16em] text-deep-green uppercase">
                    04 · STRUCTURE
                  </span>
                  <span className="font-mono text-[11px] text-ink-secondary">LISTENER PATH</span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">
                  Clarity
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Learn how to communicate an idea in a way that is easier to follow.
                </p>
              </div>

              {/* Three-beat editorial thread */}
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-border-paper bg-bg p-3.5">
                  <span className="font-mono text-[10px] text-olive uppercase">1 · CONTEXT</span>
                  <p className="mt-1 text-xs font-medium text-ink">State the problem first</p>
                </div>
                <div className="rounded-xl border border-border-paper bg-bg p-3.5">
                  <span className="font-mono text-[10px] text-terracotta uppercase">2 · ACTION</span>
                  <p className="mt-1 text-xs font-medium text-ink">Share what you changed</p>
                </div>
                <div className="rounded-xl border border-deep-green/35 bg-surface-elevated p-3.5">
                  <span className="font-mono text-[10px] text-deep-green uppercase">3 · RESULT</span>
                  <p className="mt-1 text-xs font-medium text-ink">Close with the outcome</p>
                </div>
              </div>
            </article>
          </Reveal>

          {/* 5. Natural English (Full-width Editorial Feature Strip) */}
          <Reveal delayMs={120} className="lg:col-span-12">
            <article className="rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-8 lg:p-9">
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
                <div className="lg:col-span-5">
                  <span className="font-mono text-xs font-medium tracking-[0.16em] text-terracotta uppercase">
                    05 · AUTHENTIC EXPRESSION
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-semibold tracking-tight text-ink sm:text-[1.7rem]">
                    Natural English
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                    Receive clearer English suggestions while preserving the original meaning and
                    personality.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                  <div className="rounded-xl border border-border-paper/80 bg-bg/90 p-4">
                    <span className="font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
                      YOUR NATURAL THOUGHT
                    </span>
                    <p className="mt-2 text-sm leading-relaxed text-ink">
                      &ldquo;Sir, matlab I tried fixing the bug yesterday only, par logs were not
                      showing properly.&rdquo;
                    </p>
                  </div>

                  <div className="rounded-xl border border-deep-green/35 bg-bg p-4">
                    <span className="font-mono text-[10px] tracking-wider text-deep-green uppercase">
                      CLEARER PHRASING · SAME VOICE
                    </span>
                    <p className="mt-2 text-sm leading-relaxed text-ink">
                      &ldquo;I worked on the bug yesterday, but the logs weren&apos;t surfacing the
                      error clearly yet.&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

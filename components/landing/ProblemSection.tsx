export function ProblemSection() {
  return (
    <section
      id="why-speakwell"
      className="relative border-b border-border-paper/70 py-16 sm:py-22 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Header */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end lg:gap-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5">
              <span className="font-mono text-xs font-medium tracking-[0.18em] text-terracotta uppercase">
                01 / THE FRICTION
              </span>
              <span className="h-px w-8 bg-border-paper" aria-hidden="true" />
            </div>

            <h2 className="mt-4 font-display text-3xl leading-[1.12] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.65rem]">
              Knowing the answer shouldn&apos;t be the hardest part of saying it.
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-base leading-relaxed text-ink-secondary sm:text-[17px]">
              Sometimes you know exactly what you want to say, but finding the words, maintaining
              your flow and expressing your thoughts clearly can be difficult.
            </p>
          </div>
        </div>

        {/* Editorial Manuscript Comparison Visual */}
        <div
          id="how-it-works"
          className="mt-12 rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-[0_16px_38px_-18px_var(--paper-shadow)] sm:mt-14 sm:p-8 lg:p-10"
        >
          {/* Manuscript Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-paper pb-4">
            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-medium tracking-[0.14em] text-olive uppercase">
                ILLUSTRATIVE EXAMPLE
              </span>
              <span className="hidden h-3 w-px bg-border-paper sm:inline-block" aria-hidden="true" />
              <span className="font-mono text-xs text-ink-secondary">
                Prompt: &ldquo;Why did you choose this architecture?&rdquo;
              </span>
            </div>

            {/* Editorial Markup Legend */}
            <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-terracotta/25 ring-1 ring-terracotta/60" />
                Filler words
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 border-b-2 border-dashed border-olive" />
                Repeated phrase
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded border border-border-paper bg-bg px-1 py-0.5 text-[10px]">
                  ···
                </span>
                Long pause
              </span>
            </div>
          </div>

          {/* Two-Column Editorial Spread: Raw vs Clearer */}
          <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Sheet: Unedited Spoken Thought */}
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-terracotta uppercase">
                  A // WHAT OFTEN COMES OUT
                </span>
                <span className="font-mono text-[11px] text-ink-secondary">UNEDITED FLOW</span>
              </div>

              <div className="mt-4 rounded-xl border border-border-paper/80 bg-bg/90 p-5 sm:p-6">
                <p className="text-[15px] leading-[1.95] text-ink sm:text-base">
                  &ldquo;So,{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    like
                  </mark>
                  ,{" "}
                  <span className="border-b-2 border-dashed border-olive pb-0.5">
                    we chose Postgres because
                  </span>{" "}
                  <span className="mx-1 inline-flex items-center rounded border border-border-paper bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                    pause · 2.4s
                  </span>{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    basically
                  </mark>{" "}
                  <span className="border-b-2 border-dashed border-olive pb-0.5">
                    we chose Postgres because
                  </span>{" "}
                  our data had,{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    you know
                  </mark>
                  , relations and{" "}
                  <span className="mx-1 inline-flex items-center rounded border border-border-paper bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                    pause · 1.8s
                  </span>{" "}
                  <mark className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4">
                    actually
                  </mark>{" "}
                  it was easier for{" "}
                  <span className="border-b-2 border-dashed border-olive pb-0.5">
                    the team to, to
                  </span>{" "}
                  query.&rdquo;
                </p>

                {/* Editorial margin observations */}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-border-paper/70 pt-4 font-mono text-[11px] text-ink-secondary">
                  <span className="rounded-full border border-terracotta/35 bg-terracotta/10 px-2.5 py-1 text-terracotta">
                    4 filler words
                  </span>
                  <span className="rounded-full border border-olive/40 bg-olive/10 px-2.5 py-1 text-olive">
                    2 repeated phrases
                  </span>
                  <span className="rounded-full border border-border-paper bg-surface px-2.5 py-1">
                    2 long pauses
                  </span>
                </div>
              </div>
            </div>

            {/* Right Sheet: Clearer Version of the Same Response */}
            <div className="lg:col-span-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
                  B // THE SAME IDEA, CLEARER
                </span>
                <span className="font-mono text-[11px] text-deep-green">SAME VOICE</span>
              </div>

              <div className="mt-4 rounded-xl border border-deep-green/35 bg-surface/55 p-5 sm:p-6">
                <p className="text-[15px] leading-[1.95] text-ink sm:text-base">
                  &ldquo;We chose Postgres because our data is{" "}
                  <span className="border-b border-deep-green/50 font-medium text-deep-green">
                    highly relational
                  </span>
                  . Having strict schemas and predictable joins made it{" "}
                  <span className="border-b border-deep-green/50 font-medium text-deep-green">
                    much faster for the team
                  </span>{" "}
                  to write reliable queries as the project grew.&rdquo;
                </p>

                <div className="mt-5 flex flex-col gap-3 border-t border-border-paper/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Same technical point. No robotic script — just cleaner structure and pacing.
                  </p>
                  <a
                    href="#top"
                    className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-deep-green transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
                  >
                    <span>Back to top</span>
                    <span aria-hidden="true">↑</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

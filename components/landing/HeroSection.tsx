import { StartPractisingLink } from "@/components/auth/StartPractisingLink";
import { HeroWaveform } from "./HeroWaveform";

export function HeroSection() {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-border-paper/70 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-18 lg:pb-24"
    >
      {/* Organic stationery-inspired background shapes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg
          className="absolute -top-20 -right-24 h-[420px] w-[420px] text-olive/10 sm:h-[520px] sm:w-[520px]"
          viewBox="0 0 400 400"
          fill="currentColor"
        >
          <path d="M312.5,79.5Q354,139,346,207.5Q338,276,279,317.5Q220,359,149.5,337.5Q79,316,52.5,247Q26,178,68.5,112.5Q111,47,191,33.5Q271,20,312.5,79.5Z" />
        </svg>
        <svg
          className="absolute -bottom-28 -left-24 h-[340px] w-[340px] text-terracotta/10"
          viewBox="0 0 400 400"
          fill="currentColor"
        >
          <path d="M294,95Q346,150,331,222Q316,294,248.5,329.5Q181,365,114.5,325.5Q48,286,44.5,208Q41,130,104.5,85Q168,40,242,40Q242,40,294,95Z" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Editorial Copy & CTAs */}
          <div className="lg:col-span-6">
            <div className="animate-enter inline-flex items-center gap-2.5">
              <span className="h-px w-6 bg-terracotta" aria-hidden="true" />
              <p className="font-mono text-xs font-medium tracking-[0.2em] text-olive uppercase">
                YOUR VOICE. YOUR JOURNEY.
              </p>
            </div>

            <h1 className="animate-enter-delay-1 mt-5 font-display text-4xl leading-[1.08] font-semibold tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]">
              Your thoughts deserve to be{" "}
              <span className="relative inline-block font-script text-[1.32em] leading-[0.85] font-normal text-terracotta">
                heard.
                <svg
                  className="pointer-events-none absolute -bottom-1.5 left-0 h-2.5 w-full text-terracotta/55"
                  viewBox="0 0 120 12"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M2 8.5C34 3.5 82 2.5 118 7.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="animate-enter-delay-2 mt-6 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              You already know what you want to say. Let&apos;s help you express it with clarity
              and confidence.
            </p>

            {/* CTAs */}
            <div className="animate-enter-delay-3 mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <StartPractisingLink className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-3.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green">
                <span>Start Practising</span>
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
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </StartPractisingLink>

              <a
                href="#why-speakwell"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-border-paper bg-surface-elevated/70 px-6 py-3.5 text-sm font-medium text-ink transition-all duration-200 hover:border-olive hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
              >
                Discover how it works
              </a>
            </div>

            {/* Language & Voice Note */}
            <div className="animate-enter-delay-3 mt-7 flex items-start gap-2.5 border-t border-border-paper/80 pt-5">
              <span
                className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-olive"
                aria-hidden="true"
              />
              <p className="text-sm leading-relaxed text-ink-secondary">
                Practice in English, Hindi or Hinglish. Improve without losing your voice.
              </p>
            </div>
          </div>

          {/* Right Column: Art-Directed Speaking-Practice Composition */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-lg lg:max-w-none">
              {/* Background stacked paper sheet (stationery layer) */}
              <div
                className="pointer-events-none absolute -inset-x-2 top-3 bottom-5 hidden rounded-2xl border border-border-paper bg-surface/65 sm:block lg:-right-3 lg:left-4 lg:rotate-1"
                aria-hidden="true"
              />

              {/* Main Journal / Practice Sheet */}
              <div className="relative rounded-2xl border border-border-paper bg-surface-elevated p-5 shadow-[0_18px_40px_-18px_var(--paper-shadow)] sm:p-7">
                {/* Editorial header strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-paper/80 pb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/35 bg-terracotta/10 px-2.5 py-1 font-mono text-[11px] font-medium text-terracotta">
                      <span
                        className="h-2 w-2 rounded-full bg-terracotta animate-rec-dot"
                        aria-hidden="true"
                      />
                      REC · 00:42
                    </span>
                    <span className="font-mono text-[11px] tracking-wider text-ink-secondary">
                      FIG. 01
                    </span>
                  </div>

                  <span className="font-mono text-[11px] tracking-wider text-olive uppercase">
                    01 // VOICE CADENCE
                  </span>
                </div>

                {/* Floating Practice-Question Card (recomposed cleanly on mobile, overlapping on desktop) */}
                <div className="mt-4 rounded-xl border border-border-paper bg-bg p-4 shadow-sm sm:mt-5 lg:-mr-6 lg:ml-6 animate-float-slow">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-terracotta uppercase whitespace-nowrap">
                      02 · PRACTICE PROMPT
                    </span>
                    <span className="rounded bg-surface px-2 py-0.5 font-mono text-[10px] text-ink-secondary whitespace-nowrap">
                      EN / HI / HINGLISH
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base leading-snug font-medium text-ink sm:text-[17px]">
                    &ldquo;Tell me about a project you built, and one thing you&apos;d approach
                    differently today.&rdquo;
                  </p>
                </div>

                {/* Oversized Animated Waveform */}
                <div className="mt-5 rounded-xl border border-border-paper/70 bg-bg-secondary/60 px-3 py-3 sm:px-4">
                  <HeroWaveform />
                </div>

                {/* Small Transcript Snippets & Editorial Annotations */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="rounded-xl border border-border-paper/80 bg-bg/85 p-3.5 sm:col-span-8 animate-float-delayed">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] tracking-wider text-olive uppercase">
                        03 · TRANSCRIPT SNIPPET
                      </span>
                      <span className="font-mono text-[10px] text-ink-secondary">DRAFT</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink sm:text-[13px]">
                      &ldquo;In my final-year project, our API started timing out under load — so
                      we profiled the queries first before caching.&rdquo;
                    </p>
                  </div>

                  <div className="flex flex-row items-center justify-between rounded-xl border border-dashed border-olive/50 bg-olive/10 p-3 sm:col-span-4 sm:flex-col sm:items-start">
                    <span className="font-mono text-[10px] tracking-wider text-deep-green uppercase">
                      MARGIN NOTE
                    </span>
                    <p className="text-xs font-medium text-ink sm:mt-1">
                      Direct opening, steady rhythm.
                    </p>
                  </div>
                </div>
              </div>

              {/* Subtle archival footnote below composition */}
              <div className="mt-5 flex items-center justify-between px-1 font-mono text-[10px] tracking-wider text-ink-secondary">
                <span>ILLUSTRATIVE PRACTICE JOURNAL</span>
                <span>SPEAKWELL // VOL. 01</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

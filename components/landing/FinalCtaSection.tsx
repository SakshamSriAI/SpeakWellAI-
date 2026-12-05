import { StartPractisingLink } from "@/components/auth/StartPractisingLink";
import { FinalCtaCommunityStage } from "./FinalCtaCommunityStage";
import { Reveal } from "./Reveal";

export function FinalCtaSection() {
  return (
    <section className="relative overflow-hidden border-b border-border-paper/70 pt-20 pb-0 sm:pt-24 lg:pt-28">
      {/* Subtle Organic Paper Shapes */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg
          className="animate-float-slow absolute -top-16 left-1/2 h-[360px] w-[360px] -translate-x-1/2 text-olive/10 sm:h-[480px] sm:w-[480px]"
          viewBox="0 0 400 400"
          fill="currentColor"
        >
          <path d="M312.5,79.5Q354,139,346,207.5Q338,276,279,317.5Q220,359,149.5,337.5Q79,316,52.5,247Q26,178,68.5,112.5Q111,47,191,33.5Q271,20,312.5,79.5Z" />
        </svg>
        <svg
          className="animate-float-delayed absolute top-16 right-8 h-[240px] w-[240px] text-terracotta/10"
          viewBox="0 0 400 400"
          fill="currentColor"
        >
          <path d="M294,95Q346,150,331,222Q316,294,248.5,329.5Q181,365,114.5,325.5Q48,286,44.5,208Q41,130,104.5,85Q168,40,242,40Q242,40,294,95Z" />
        </svg>
      </div>

      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <Reveal>
          <p className="font-mono text-xs font-medium tracking-[0.2em] text-olive uppercase">
            FIND YOUR VOICE. OWN YOUR WORDS.
          </p>

          <h2 className="mt-5 font-display text-4xl leading-[1.06] font-semibold tracking-tight text-ink sm:text-5xl lg:text-6xl">
            Your thoughts deserve to be heard.
          </h2>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
            Every conversation is a chance to become a better version of yourself. Start
            practising, find your voice, and express what you truly know.
          </p>

          <div className="mt-9 flex justify-center">
            <StartPractisingLink className="inline-flex items-center justify-center gap-2.5 rounded-full bg-deep-green px-7 py-4 text-sm font-medium text-[#F3EBDD] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green dark:text-[#292720]">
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
          </div>
        </Reveal>
      </div>

      <FinalCtaCommunityStage />
    </section>
  );
}

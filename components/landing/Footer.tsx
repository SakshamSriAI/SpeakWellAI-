import { StartPractisingLink } from "@/components/auth/StartPractisingLink";

export function Footer() {
  return (
    <footer className="bg-bg-secondary/70 py-10">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="max-w-sm">
          <a
            href="#top"
            className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
          >
            SpeakWell<span className="text-terracotta">AI</span>
          </a>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
            A voice-first speaking coach helping students and freshers speak with clarity—without
            losing their natural voice.
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 sm:items-end">
          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-ink-secondary" aria-label="Footer navigation">
            <a
              href="#how-it-works"
              className="transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
            >
              How it works
            </a>
            <a
              href="#why-speakwell"
              className="transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
            >
              Why SpeakWellAI
            </a>
            <StartPractisingLink className="text-deep-green transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green">
              Start practising
            </StartPractisingLink>
          </nav>

          <p className="font-mono text-[11px] text-ink-secondary/85">
            © 2026 SpeakWellAI. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}

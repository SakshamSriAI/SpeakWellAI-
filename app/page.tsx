import { HeroSection } from "@/components/landing/HeroSection";
import { Navbar } from "@/components/landing/Navbar";
import { ProblemSection } from "@/components/landing/ProblemSection";
import { SpeakingTicker } from "@/components/landing/SpeakingTicker";

export default function Home() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <Navbar />

      <main className="flex-1">
        <HeroSection />
        <SpeakingTicker />
        <ProblemSection />
      </main>

      <footer className="bg-bg-secondary/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display text-base font-semibold tracking-tight text-ink">
              SpeakWell<span className="text-terracotta">AI</span>
            </span>
            <span className="h-3 w-px bg-border-paper" aria-hidden="true" />
            <span className="font-mono text-xs text-ink-secondary">
              Voice-first speaking coach
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-ink-secondary">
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
            <span className="font-mono text-[11px] text-olive">EN · HI · HINGLISH</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

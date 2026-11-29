import Link from "next/link";
import { AccountControl } from "@/components/auth/AccountControl";
import { ThemeToggle } from "@/components/landing/ThemeToggle";

interface PracticeHeaderProps {
  backHref?: string;
  backLabel?: string;
}

export function PracticeHeader({
  backHref = "/",
  backLabel = "Back to home",
}: PracticeHeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border-paper/70 bg-bg/90 backdrop-blur-md transition-colors duration-300">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            href="/"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green sm:gap-2"
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full border border-olive/45 bg-surface text-deep-green transition-transform duration-200 group-hover:scale-105 sm:h-7 sm:w-7"
              aria-hidden="true"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 12h2M8 7v10M12 4v16M16 8v8M20 11v2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-ink sm:text-lg">
              SpeakWell<span className="text-terracotta">AI</span>
            </span>
          </Link>

          <span className="hidden h-4 w-px bg-border-paper sm:inline-block" aria-hidden="true" />
          <span className="hidden font-mono text-[11px] tracking-[0.16em] text-olive uppercase sm:inline-block">
            PRACTICE STUDIO
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            href="/progress"
            className="inline-flex items-center whitespace-nowrap rounded-full border border-border-paper bg-surface-elevated/70 px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-olive hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <span>Progress</span>
          </Link>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border-paper bg-surface-elevated/70 px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-olive hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden sm:inline">{backLabel}</span>
            <span className="sm:hidden">Back</span>
          </Link>
          <AccountControl />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

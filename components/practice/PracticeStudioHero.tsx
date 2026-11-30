import type { LanguageMode } from "@/types/practice-ui";

interface PracticeStudioHeroProps {
  languageMode: LanguageMode;
  onSelectLanguage: (language: LanguageMode) => void;
  isMockMode?: boolean;
}

const LANGUAGE_OPTIONS: { value: LanguageMode; label: string }[] = [
  { value: "en-IN", label: "English (IN)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "hi-IN", label: "Hindi" },
];

export function PracticeStudioHero({
  languageMode,
  onSelectLanguage,
  isMockMode = false,
}: PracticeStudioHeroProps) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {isMockMode && (
          <span className="mb-2.5 inline-block rounded-full border border-[#E8E1D5] bg-[#F7EDE2] px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#A15C25] uppercase dark:border-terracotta/40 dark:bg-terracotta/15 dark:text-terracotta">
            DEMO MODE
          </span>
        )}
        <h1 className="font-display text-3xl leading-[1.12] font-semibold tracking-tight text-[#161917] sm:text-4xl lg:text-[2.65rem] dark:text-ink">
          Let&apos;s find your voice.
        </h1>
        <p className="mt-2.5 text-base leading-relaxed text-[#737772] sm:text-lg dark:text-ink-secondary">
          Choose a situation and start practising.
        </p>
      </div>

      <div className="shrink-0">
        <p className="mb-1.5 font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:text-ink-secondary">
          SPEAKING LANGUAGE
        </p>
        <div
          className="inline-flex rounded-full border border-[#E8E1D5] bg-[#FCFAF6] p-1 dark:border-border-paper dark:bg-surface-elevated"
          role="group"
          aria-label="Select speaking language"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = languageMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelectLanguage(opt.value)}
                aria-pressed={active}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:focus-visible:outline-deep-green ${
                  active
                    ? "bg-[#134E43] text-[#F3EBDD] dark:bg-deep-green dark:text-[#292720]"
                    : "text-[#737772] hover:text-[#161917] dark:text-ink-secondary dark:hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}

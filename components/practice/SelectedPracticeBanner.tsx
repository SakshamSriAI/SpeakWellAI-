import type { DifficultyLevel, PracticeQuestion } from "@/types/practice-ui";

interface SelectedPracticeBannerProps {
  categoryTitle: string;
  difficulty: DifficultyLevel;
  leadQuestion: PracticeQuestion | null;
  loadingQuestions: boolean;
  questionsError: string | null;
  starting: boolean;
  onStart: () => void;
}

export function SelectedPracticeBanner({
  categoryTitle,
  difficulty,
  leadQuestion,
  loadingQuestions,
  questionsError,
  starting,
  onStart,
}: SelectedPracticeBannerProps) {
  return (
    <section
      aria-label="Selected practice situation"
      className="rounded-2xl border border-[#134E43]/30 bg-[#EBF4F1]/65 p-5 sm:p-6 dark:border-deep-green/35 dark:bg-surface-elevated"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[10px] font-medium tracking-[0.16em] text-[#134E43] uppercase dark:text-deep-green">
            SELECTED SITUATION · {categoryTitle} · {difficulty}
          </p>

          {leadQuestion ? (
            <div className="mt-2">
              <p className="text-xs font-medium text-[#737772] dark:text-ink-secondary">
                Problem Statement:
              </p>
              <p className="mt-1 text-sm leading-relaxed font-medium text-[#161917] sm:text-base dark:text-ink">
                &ldquo;{leadQuestion.prompt}&rdquo;
              </p>
            </div>
          ) : loadingQuestions ? (
            <p className="mt-2 font-mono text-xs text-[#737772] dark:text-ink-secondary">
              Loading prompt...
            </p>
          ) : (
            <p className="mt-2 text-sm leading-relaxed text-[#737772] dark:text-ink-secondary">
              {questionsError
                ? "Prompts unavailable right now."
                : "No pre-seeded prompts found for this filter—you can still start a session."}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={starting}
          onClick={onStart}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#134E43] px-6 py-3.5 text-sm font-medium text-[#F3EBDD] transition-colors hover:bg-[#0F3F36] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:bg-deep-green dark:text-[#292720] dark:hover:opacity-90 dark:focus-visible:outline-deep-green"
        >
          <span>{starting ? "Starting..." : "Start Practising"}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

import type { PracticeQuestion } from "@/types/practice-ui";

interface RecommendedQuestionCardProps {
  question: PracticeQuestion;
  categoryTitle: string;
  starting: boolean;
  onStart: () => void;
}

export function RecommendedQuestionCard({
  question,
  categoryTitle,
  starting,
  onStart,
}: RecommendedQuestionCardProps) {
  const note = question.guidance || question.languagesNote;

  return (
    <section
      aria-label="Recommended practice question"
      className="mt-8 rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 sm:p-7 dark:border-border-paper dark:bg-surface-elevated"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#EBF4F1] px-3 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-[#134E43] uppercase dark:bg-deep-green/15 dark:text-deep-green">
              RECOMMENDATION · {categoryTitle}
            </span>
          </div>

          <h2 className="mt-3 font-display text-xl leading-snug font-semibold text-[#161917] sm:text-2xl dark:text-ink">
            &ldquo;{question.prompt}&rdquo;
          </h2>

          {note && (
            <p className="mt-2 text-sm leading-relaxed text-[#737772] dark:text-ink-secondary">
              {note}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={starting}
          onClick={onStart}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#134E43] px-6 py-3 text-sm font-medium text-[#F3EBDD] transition-colors hover:bg-[#0F3F36] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:bg-deep-green dark:text-[#292720] dark:hover:opacity-90 dark:focus-visible:outline-deep-green"
        >
          <span>{starting ? "Starting..." : "Start Practising"}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}

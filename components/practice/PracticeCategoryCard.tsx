import type { PracticeCategory, PracticeCategoryId } from "@/types/practice-ui";

interface PracticeCategoryCardProps {
  category: PracticeCategory;
  selected: boolean;
  onSelect: (id: PracticeCategoryId) => void;
}

function CategoryIcon({ id }: { id: PracticeCategoryId }) {
  switch (id) {
    case "technical-interview":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case "hr-interview":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "college-viva":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "presentation":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="18" height="12" x="3" y="4" rx="2" />
          <path d="M12 16v4" />
          <path d="M8 20h8" />
        </svg>
      );
    case "workplace-communication":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="20" height="14" x="2" y="7" rx="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case "everyday-conversation":
      return (
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
        </svg>
      );
  }
}

export function PracticeCategoryCard({
  category,
  selected,
  onSelect,
}: PracticeCategoryCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(category.id)}
      aria-pressed={selected}
      className={`group flex h-full w-full flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
        selected
          ? "border-deep-green bg-surface-elevated shadow-[0_14px_30px_-16px_var(--paper-shadow)] ring-1 ring-deep-green/35"
          : "border-border-paper bg-surface-elevated/60 hover:border-olive hover:bg-surface-elevated"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
              selected
                ? "border-deep-green/30 bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                : "border-border-paper bg-bg text-olive group-hover:text-ink"
            }`}
          >
            <CategoryIcon id={category.id} />
          </span>

          <span
            className={`font-mono text-[10px] tracking-wider uppercase ${
              selected ? "text-deep-green font-medium" : "text-ink-secondary"
            }`}
          >
            {selected ? "SELECTED" : `${category.questionCount} PROMPTS`}
          </span>
        </div>

        <h2 className="mt-4 font-display text-xl font-semibold tracking-tight text-ink">
          {category.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          {category.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border-paper/70 pt-3 font-mono text-[11px]">
        <span className="text-ink-secondary">{category.shortLabel}</span>
        <span className={selected ? "text-deep-green font-medium" : "text-terracotta"}>
          {selected ? "Ready →" : "Select"}
        </span>
      </div>
    </button>
  );
}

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
      className={`group flex h-full w-full flex-col justify-between rounded-2xl border p-5 text-left transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:focus-visible:outline-deep-green ${
        selected
          ? "border-[#134E43] bg-[#FCFAF6] ring-1 ring-[#134E43]/25 dark:border-deep-green dark:bg-surface-elevated dark:ring-deep-green/35"
          : "border-[#E8E1D5] bg-[#FAF8F5] hover:border-[#134E43]/45 hover:bg-[#FCFAF6] dark:border-border-paper dark:bg-surface-elevated/60 dark:hover:border-olive dark:hover:bg-surface-elevated"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-3">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
              selected
                ? "border-[#134E43]/25 bg-[#134E43] text-[#F3EBDD] dark:border-deep-green/30 dark:bg-deep-green dark:text-[#292720]"
                : "border-[#E8E1D5] bg-[#FCFAF6] text-[#134E43] group-hover:border-[#134E43]/30 dark:border-border-paper dark:bg-bg dark:text-olive dark:group-hover:text-ink"
            }`}
          >
            <CategoryIcon id={category.id} />
          </span>

          {selected && (
            <span className="rounded-full bg-[#EBF4F1] px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#134E43] uppercase dark:bg-deep-green/15 dark:text-deep-green">
              Selected
            </span>
          )}
        </div>

        <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-[#161917] dark:text-ink">
          {category.title}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#737772] dark:text-ink-secondary">
          {category.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#E8E1D5]/80 pt-3 font-mono text-[11px] dark:border-border-paper/70">
        <span className="text-[#737772] dark:text-ink-secondary">
          {category.shortLabel}
        </span>
        <span
          className={
            selected
              ? "font-medium text-[#134E43] dark:text-deep-green"
              : "text-[#A15C25] dark:text-terracotta"
          }
        >
          {selected ? "Active →" : "Choose"}
        </span>
      </div>
    </button>
  );
}

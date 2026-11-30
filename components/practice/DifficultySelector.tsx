import type { DifficultyLevel } from "@/types/practice-ui";

interface DifficultySelectorProps {
  value: DifficultyLevel;
  onChange: (difficulty: DifficultyLevel) => void;
}

const DIFFICULTY_OPTIONS: {
  value: DifficultyLevel;
  label: string;
  tagline: string;
  points: string[];
}[] = [
  {
    value: "beginner",
    label: "Beginner",
    tagline: "Build comfort & clear expression",
    points: [
      "Basic everyday questions",
      "Short and simple responses",
      "Support for building confidence",
    ],
  },
  {
    value: "intermediate",
    label: "Intermediate",
    tagline: "Develop flow & structure",
    points: [
      "More detailed questions",
      "Situational and explanatory responses",
      "Focus on fluency, vocabulary and structure",
    ],
  },
  {
    value: "advanced",
    label: "Advanced",
    tagline: "Sharpen precision under pressure",
    points: [
      "Challenging interview & workplace scenarios",
      "Complex questions requiring structured answers",
      "Focus on precision, clarity and confidence",
    ],
  },
];

export function DifficultySelector({ value, onChange }: DifficultySelectorProps) {
  return (
    <section aria-label="Select difficulty">
      <div className="mb-3">
        <h2 className="font-display text-xl font-semibold tracking-tight text-[#161917] dark:text-ink">
          Select Difficulty
        </h2>
      </div>

      <div
        role="radiogroup"
        aria-label="Difficulty level"
        className="flex flex-col gap-3"
      >
        {DIFFICULTY_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`flex w-full flex-col rounded-2xl border p-4 text-left transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:focus-visible:outline-deep-green ${
                selected
                  ? "border-[#134E43] bg-[#FCFAF6] ring-1 ring-[#134E43]/25 dark:border-deep-green dark:bg-surface-elevated dark:ring-deep-green/35"
                  : "border-[#E8E1D5] bg-[#FAF8F5] hover:border-[#134E43]/45 hover:bg-[#FCFAF6] dark:border-border-paper dark:bg-surface-elevated/55 dark:hover:border-olive dark:hover:bg-surface-elevated"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-base font-semibold text-[#161917] dark:text-ink">
                  {option.label}
                </span>
                {selected && (
                  <span className="rounded-full bg-[#EBF4F1] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#134E43] uppercase dark:bg-deep-green/15 dark:text-deep-green">
                    Selected
                  </span>
                )}
              </div>

              <p className="mt-1.5 inline-block self-start rounded-md bg-[#F7EDE2] px-2 py-0.5 text-xs font-medium text-[#A15C25] dark:bg-terracotta/15 dark:text-terracotta">
                {option.tagline}
              </p>

              <ul className="mt-3 space-y-1.5">
                {option.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs leading-relaxed text-[#737772] dark:text-ink-secondary"
                  >
                    <span
                      className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                        selected
                          ? "bg-[#134E43] dark:bg-deep-green"
                          : "bg-[#737772]/60 dark:bg-olive/70"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </section>
  );
}

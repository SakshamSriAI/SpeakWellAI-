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
    <section className="mt-8" aria-label="Select practice difficulty">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-olive uppercase">
            DIFFICULTY LEVEL
          </span>
          <h2 className="mt-1 font-display text-lg font-semibold tracking-tight text-ink">
            Choose how challenging you want the prompts
          </h2>
        </div>
        <span className="font-mono text-[11px] text-ink-secondary">
          Affects question complexity
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label="Difficulty level"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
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
              className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                selected
                  ? "border-deep-green bg-surface-elevated shadow-[0_12px_26px_-16px_var(--paper-shadow)] ring-1 ring-deep-green/35"
                  : "border-border-paper bg-surface-elevated/55 hover:border-olive hover:bg-surface-elevated"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-ink">
                    {option.label}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${
                      selected
                        ? "border-deep-green/35 bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                        : "border-border-paper bg-bg text-ink-secondary"
                    }`}
                  >
                    {selected ? "Selected" : option.value}
                  </span>
                </div>

                <p className="mt-1 font-mono text-[11px] text-terracotta">
                  {option.tagline}
                </p>

                <ul className="mt-3 space-y-1.5">
                  {option.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary"
                    >
                      <span
                        className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                          selected ? "bg-deep-green" : "bg-olive/70"
                        }`}
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

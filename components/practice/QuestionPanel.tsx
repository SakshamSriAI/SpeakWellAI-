"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  DifficultyLevel,
  PracticeCategory,
  PracticeQuestion,
} from "@/types/practice-ui";

interface QuestionPanelProps {
  category: PracticeCategory;
  difficulty?: DifficultyLevel | null;
  questions: PracticeQuestion[];
  currentQuestion: PracticeQuestion;
  attemptNumber: 1 | 2;
  onSelectQuestion: (questionId: string) => void;
  onStartSpeaking: () => void;
}

export function QuestionPanel({
  category,
  difficulty,
  questions,
  currentQuestion,
  attemptNumber,
  onSelectQuestion,
  onStartSpeaking,
}: QuestionPanelProps) {
  const [prepSecondsLeft, setPrepSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (prepSecondsLeft === null || prepSecondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setPrepSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [prepSecondsLeft]);

  return (
    <div className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9">
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-paper/80 pb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-olive/40 bg-olive/12 px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-olive uppercase">
            {category.title}
          </span>
          {difficulty && (
            <span className="rounded-full border border-terracotta/35 bg-terracotta/10 px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-terracotta uppercase">
              {difficulty}
            </span>
          )}
          {attemptNumber === 2 && (
            <span className="rounded-full border border-deep-green/40 bg-deep-green/12 px-3 py-1 font-mono text-[11px] font-medium text-deep-green uppercase">
              ATTEMPT 02 · SAME QUESTION
            </span>
          )}
        </div>

        <Link
          href="/practice"
          className="font-mono text-xs text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
        >
          ← Change situation
        </Link>
      </div>

      {/* Large Readable Question */}
      <div className="mt-7">
        <p className="font-mono text-[11px] tracking-[0.16em] text-terracotta uppercase">
          PRACTICE PROMPT
        </p>
        <h1 className="mt-3 font-display text-2xl leading-[1.18] font-semibold tracking-tight text-ink sm:text-3xl lg:text-[2.15rem]">
          &ldquo;{currentQuestion.prompt}&rdquo;
        </h1>
      </div>

      {/* Short Preparation Guidance */}
      <div className="mt-6 rounded-xl border border-border-paper/80 bg-bg/85 p-4 sm:p-5">
        <p className="font-mono text-[10px] tracking-wider text-olive uppercase">
          QUICK GUIDANCE
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary sm:text-base">
          {currentQuestion.guidance}
        </p>
        <p className="mt-2 font-mono text-[11px] text-ink-secondary/90">
          {currentQuestion.languagesNote} · Suggested ~{currentQuestion.suggestedDurationSeconds}s
        </p>
      </div>

      {/* Switch Question in Category */}
      {questions.length > 1 && attemptNumber === 1 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] text-ink-secondary mr-1">Prompts:</span>
          {questions.map((q, idx) => {
            const active = q.id === currentQuestion.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setPrepSecondsLeft(null);
                  onSelectQuestion(q.id);
                }}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                  active
                    ? "border-deep-green bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                    : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                }`}
              >
                Prompt 0{idx + 1}
              </button>
            );
          })}
        </div>
      )}

      {/* Optional Prep Countdown & Start Speaking */}
      <div className="mt-8 flex flex-col items-stretch justify-between gap-3 border-t border-border-paper/80 pt-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          {prepSecondsLeft === null ? (
            <button
              type="button"
              onClick={() => setPrepSecondsLeft(15)}
              className="inline-flex items-center justify-center rounded-full border border-border-paper bg-bg px-4 py-2.5 font-mono text-xs text-ink-secondary transition-colors hover:border-olive hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
            >
              Take 15s to prepare
            </button>
          ) : prepSecondsLeft > 0 ? (
            <div className="inline-flex items-center gap-2.5 rounded-full border border-olive/45 bg-olive/12 px-4 py-2 font-mono text-xs text-ink">
              <span>Prep timer: {String(prepSecondsLeft).padStart(2, "0")}s</span>
              <button
                type="button"
                onClick={() => setPrepSecondsLeft(null)}
                className="text-ink-secondary underline hover:text-ink cursor-pointer"
              >
                Reset
              </button>
            </div>
          ) : (
            <span className="font-mono text-xs text-deep-green">
              Ready whenever you are.
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onStartSpeaking}
          className="inline-flex items-center justify-center gap-2.5 rounded-full bg-deep-green px-7 py-3.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
        >
          <span>Start Speaking</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

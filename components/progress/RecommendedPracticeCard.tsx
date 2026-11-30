"use client";

import Link from "next/link";
import { practiceService } from "@/lib/practice/practice-service";
import type {
  PersonalLearningPathData,
  ProgressNextFocusItem,
} from "@/types/practice-ui";

interface RecommendedPracticeCardProps {
  learningPath: PersonalLearningPathData | null;
  nextFocus: ProgressNextFocusItem[];
}

function formatTargetSkill(skill: string): string {
  return skill.replace(/_/g, " ").toUpperCase();
}

export function RecommendedPracticeCard({
  learningPath,
  nextFocus,
}: RecommendedPracticeCardProps) {
  const topRec = learningPath?.recommendations[0] ?? null;
  const dailyPlan = learningPath?.dailyPlan ?? null;
  const fallbackFocus = nextFocus[0] ?? null;
  const fallbackQuestion = practiceService.getRecommendedQuestion();

  const categoryId =
    topRec?.recommendedCategory ??
    dailyPlan?.recommendedCategory ??
    fallbackFocus?.recommendedCategory ??
    fallbackQuestion.categoryId;

  const categoryUi = practiceService.getCategoryById(categoryId);
  const difficulty =
    topRec?.suggestedDifficulty ?? dailyPlan?.suggestedDifficulty ?? "intermediate";
  const language =
    topRec?.preferredLanguage ?? dailyPlan?.preferredLanguage ?? "en-IN";
  const estimatedMinutes = topRec?.estimatedMinutes ?? 4;
  const title =
    topRec?.title ??
    fallbackFocus?.title ??
    "Build clarity & steady pacing";
  const targetSkill = topRec
    ? formatTargetSkill(topRec.targetSkill)
    : learningPath?.profile.primaryFocusSkill
      ? learningPath.profile.primaryFocusSkill.label.toUpperCase()
      : "CLARITY";
  const description =
    topRec?.explanation ??
    fallbackFocus?.description ??
    "Practise a focused prompt tailored to your recent speaking sessions.";

  const questionId =
    topRec?.recommendedQuestion?.id ??
    dailyPlan?.recommendedQuestion?.id ??
    fallbackQuestion.id;
  const promptText =
    topRec?.recommendedQuestion?.question_text ??
    dailyPlan?.recommendedQuestion?.question_text ??
    fallbackQuestion.prompt;

  const query = new URLSearchParams({
    category: categoryUi.id,
    difficulty,
    lang: language,
  });
  if (questionId) query.set("question", questionId);
  if (promptText) query.set("prompt", promptText);

  const practiceHref = `/practice/session?${query.toString()}`;

  return (
    <section
      aria-label="Recommended practice"
      data-testid="recommended-practice-card"
      className="flex flex-col justify-between rounded-2xl border border-[#E8E1D5] bg-[#FCFAF6] p-6 shadow-xs dark:border-border-paper dark:bg-surface-elevated"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-[#EFE9DD] px-3 py-1 font-mono text-[10px] font-medium tracking-[0.14em] text-[#737772] uppercase dark:bg-surface dark:text-ink-secondary">
            {categoryUi.title} · {difficulty} · ~{estimatedMinutes} MIN
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[#161917] sm:text-2xl dark:text-ink">
            {title}
          </h2>
          <span className="rounded-md bg-[#F7EDE2] px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#A15C25] uppercase dark:bg-terracotta/15 dark:text-terracotta">
            TARGETS: {targetSkill}
          </span>
        </div>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#737772] dark:text-ink-secondary">
          {description}
        </p>

        <div className="mt-4 rounded-xl border border-[#E8E1D5] bg-[#EFE9DD]/65 px-4 py-3.5 dark:border-border-paper dark:bg-bg/70">
          <p className="text-sm leading-relaxed font-medium text-[#161917] dark:text-ink">
            &ldquo;{promptText}&rdquo;
          </p>
        </div>
      </div>

      <div className="mt-5">
        <Link
          href={practiceHref}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[#134E43] px-6 py-3 text-sm font-medium text-[#F3EBDD] transition-colors hover:bg-[#0F3F36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#134E43] dark:bg-deep-green dark:text-[#292720] dark:hover:opacity-90 dark:focus-visible:outline-deep-green"
        >
          <span>Start recommended practice</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}

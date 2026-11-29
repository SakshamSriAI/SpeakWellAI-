"use client";

import Link from "next/link";
import { practiceService } from "@/lib/practice/practice-service";
import type { PersonalLearningPathData } from "@/types/practice-ui";

interface PersonalLearningPathProps {
  data: PersonalLearningPathData | null;
}

function buildPracticeHref(params: {
  category: string;
  difficulty: string;
  language: string;
  questionId?: string | null;
  promptText?: string | null;
}): string {
  const categoryUi = practiceService.getCategoryById(params.category);
  const query = new URLSearchParams({
    category: categoryUi.id,
    difficulty: params.difficulty,
    lang: params.language,
  });
  if (params.questionId) {
    query.set("question", params.questionId);
  }
  if (params.promptText) {
    query.set("prompt", params.promptText);
  }
  return `/practice/session?${query.toString()}`;
}

export function PersonalLearningPath({ data }: PersonalLearningPathProps) {
  if (!data) {
    return null;
  }

  const { profile, recommendations, dailyPlan } = data;
  const topRecommendation = recommendations[0] ?? null;
  const secondaryRecommendations = recommendations.slice(1, 3);
  const categoryUi = practiceService.getCategoryById(
    dailyPlan.recommendedCategory,
  );
  const practiceHref = buildPracticeHref({
    category: dailyPlan.recommendedCategory,
    difficulty: dailyPlan.suggestedDifficulty,
    language: dailyPlan.preferredLanguage,
    questionId: dailyPlan.recommendedQuestion?.id,
    promptText: dailyPlan.recommendedQuestion?.question_text,
  });

  const confidenceLabel =
    profile.confidenceLevel === "established"
      ? "Established profile"
      : profile.confidenceLevel === "emerging"
        ? "Building profile"
        : "Getting started";

  return (
    <section
      aria-label="Your Personal Learning Path"
      data-testid="personal-learning-path"
      className="mt-8 rounded-2xl border border-olive/35 bg-surface-elevated p-6 shadow-xs sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-paper/80 pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
            ADAPTIVE SPEAKING COACH
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
            Your Personal Learning Path
          </h2>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
            Recommendations are derived from your completed practice evaluations
            and available live delivery evidence.
          </p>
        </div>

        <span className="rounded-full border border-border-paper bg-bg px-3 py-1 font-mono text-[11px] text-ink-secondary">
          {confidenceLabel} · {profile.evidenceCount}{" "}
          {profile.evidenceCount === 1 ? "attempt" : "attempts"}
        </span>
      </div>

      {/* Strongest Skill + Main Focus + Recent Progress */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-border-paper bg-bg/70 p-4">
          <p className="font-mono text-[10px] tracking-[0.14em] text-deep-green uppercase">
            STRONGEST SKILL
          </p>
          {profile.strongestSkill ? (
            <>
              <p className="mt-1.5 font-display text-xl font-semibold text-ink">
                {profile.strongestSkill.label}{" "}
                <span className="font-mono text-sm font-normal text-deep-green">
                  {profile.strongestSkill.averageScore}/100
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {profile.strengths[0] ?? "Consistently steady across recent attempts."}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              Complete at least 2 evaluated sessions so we can identify your
              strongest dimension reliably.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border-paper bg-bg/70 p-4">
          <p className="font-mono text-[10px] tracking-[0.14em] text-terracotta uppercase">
            MAIN AREA TO IMPROVE
          </p>
          {profile.primaryFocusSkill ? (
            <>
              <p className="mt-1.5 font-display text-xl font-semibold text-ink">
                {profile.primaryFocusSkill.label}{" "}
                <span className="font-mono text-sm font-normal text-terracotta">
                  {profile.primaryFocusSkill.averageScore}/100
                </span>
              </p>
              <p className="mt-1 text-xs text-ink-secondary">
                {profile.improvementAreas[0] ??
                  "Targeted practice here will lift your overall delivery."}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              We need 2+ evaluated sessions before highlighting a recurring area
              to improve.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-border-paper bg-bg/70 p-4 sm:col-span-2 lg:col-span-1">
          <p className="font-mono text-[10px] tracking-[0.14em] text-olive uppercase">
            RECENT MOMENTUM
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {profile.recentImprovementSummary ??
              (profile.evidenceCount > 0
                ? `${profile.consistencyDays} active practice ${profile.consistencyDays === 1 ? "day" : "days"} recorded so far.`
                : "Your progress trend will appear here after your first few completed sessions.")}
          </p>
        </div>
      </div>

      {/* Today's Practice Plan */}
      <div className="mt-6 rounded-xl border border-deep-green/35 bg-bg p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-deep-green uppercase">
                TODAY&apos;S PRACTICE PLAN
              </span>
              <span className="rounded-full border border-border-paper bg-surface px-2.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                {categoryUi.title} · {dailyPlan.suggestedDifficulty} · ~
                {dailyPlan.estimatedMinutes} min
              </span>
            </div>

            <h3 className="mt-2 font-display text-lg font-semibold text-ink sm:text-xl">
              {dailyPlan.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary sm:text-sm">
              {dailyPlan.exerciseDescription}
            </p>
            {topRecommendation && (
              <p className="mt-2 text-xs text-ink-muted">
                <strong className="font-medium text-ink">Why:</strong>{" "}
                {topRecommendation.whyRecommended}
              </p>
            )}
            {dailyPlan.recommendedQuestion && (
              <p className="mt-2 rounded-lg border border-border-paper/80 bg-surface-elevated px-3 py-2 text-xs text-ink">
                <span className="font-mono text-[10px] text-olive uppercase">
                  Suggested prompt:{" "}
                </span>
                &ldquo;{dailyPlan.recommendedQuestion.question_text}&rdquo;
              </p>
            )}
          </div>

          <Link
            href={practiceHref}
            data-testid="start-recommended-practice"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-deep-green px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-deep-green/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            <span>{dailyPlan.ctaLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      {/* Additional Adaptive Recommendations */}
      {secondaryRecommendations.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {secondaryRecommendations.map((rec) => {
            const recCat = practiceService.getCategoryById(
              rec.recommendedCategory,
            );
            const recHref = buildPracticeHref({
              category: rec.recommendedCategory,
              difficulty: rec.suggestedDifficulty,
              language: rec.preferredLanguage,
              questionId: rec.recommendedQuestion?.id,
              promptText: rec.recommendedQuestion?.question_text,
            });
            return (
              <div
                key={rec.id}
                className="flex flex-col justify-between rounded-xl border border-border-paper bg-bg/60 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-olive uppercase">
                      {recCat.title} · {rec.suggestedDifficulty}
                    </span>
                    <span className="font-mono text-[10px] text-ink-muted">
                      ~{rec.estimatedMinutes} min
                    </span>
                  </div>
                  <h4 className="mt-1.5 font-display text-sm font-semibold text-ink">
                    {rec.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {rec.whyRecommended}
                  </p>
                </div>
                <Link
                  href={recHref}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-deep-green hover:underline"
                >
                  <span>{rec.actionLabel}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

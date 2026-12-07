"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { practiceService } from "@/lib/practice/practice-service";
import {
  PracticeApiError,
  type AnalysisResult,
  type AttemptComparisonData,
} from "@/types/practice-ui";
import { AttemptComparison } from "./AttemptComparison";
import { LiveInsightsSection } from "./LiveInsightsSection";

interface FeedbackPanelProps {
  sessionId?: string | null;
  attemptId?: string | null;
  categoryId?: string | null;
  questionId?: string | null;
  languageMode?: string | null;
  difficulty?: string | null;
  attemptNumber?: number;
  recordedDurationSeconds?: number;
}

const SCORE_ITEMS = [
  { key: "overall" as const, label: "Overall" },
  { key: "clarity" as const, label: "Clarity" },
  { key: "confidence" as const, label: "Confidence" },
  { key: "fluency" as const, label: "Fluency" },
  { key: "grammar" as const, label: "Grammar" },
  { key: "vocabulary" as const, label: "Vocabulary" },
];

export function FeedbackPanel({
  sessionId,
  attemptId,
  categoryId,
  questionId,
  languageMode,
  difficulty,
  attemptNumber = 1,
  recordedDurationSeconds = 0,
}: FeedbackPanelProps) {
  const router = useRouter();
  const isMockMode = practiceService.mode === "mock";
  const attempt: 1 | 2 = attemptNumber === 2 ? 2 : 1;
  const fallbackQuestion = practiceService.getQuestionById(questionId);
  const category = practiceService.getCategoryById(
    categoryId ?? fallbackQuestion.categoryId,
  );

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [comparison, setComparison] = useState<AttemptComparisonData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [showComparison, setShowComparison] = useState(attempt === 2);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!isMockMode && sessionId) {
        const detail = await practiceService.getSessionDetail(
          sessionId,
          fallbackQuestion.id,
        );
        const matchingAttempt =
          (attemptId
            ? detail.first.attemptId === attemptId
              ? detail.first
              : detail.second?.attemptId === attemptId
                ? detail.second
                : null
            : null) ??
          detail.second ??
          detail.first;

        if (!cancelled) {
          setAnalysis(matchingAttempt);
          setComparison(detail);
          setShowComparison(Boolean(detail.second));
          setLoadError(null);
          setLoading(false);
        }
        return;
      }

      const [nextAnalysis, nextComparison] = await Promise.all([
        practiceService.getAnalysisResult({
          questionId: fallbackQuestion.id,
          attemptNumber: attempt,
        }),
        practiceService.getAttemptComparison(fallbackQuestion.id),
      ]);
      if (!cancelled) {
        setAnalysis(nextAnalysis);
        setComparison(nextComparison);
        setLoadError(null);
        setLoading(false);
      }
    };

    void run().catch((err: unknown) => {
      if (cancelled) return;
      const message =
        err instanceof PracticeApiError
          ? err.message
          : "Unable to load your feedback right now. Please try again.";
      setLoadError(message);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [attempt, attemptId, fallbackQuestion.id, isMockMode, reloadKey, sessionId]);

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    setReloadKey((k) => k + 1);
  };

  const handleCompleteAndReturn = async () => {
    if (completing) return;
    if (isMockMode || !sessionId || comparison?.sessionStatus === "completed") {
      router.push("/practice");
      return;
    }

    setCompleting(true);
    setCompleteError(null);
    try {
      await practiceService.completeSession(sessionId);
      router.push("/practice");
    } catch (err) {
      if (
        err instanceof PracticeApiError &&
        err.code === "SESSION_ALREADY_COMPLETED"
      ) {
        router.push("/practice");
        return;
      }
      setCompleteError(
        err instanceof PracticeApiError
          ? err.message
          : "Could not mark session complete. Please try again.",
      );
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 font-mono text-xs text-ink-secondary sm:px-6 lg:px-8">
        Loading your feedback...
      </div>
    );
  }

  if (loadError || !analysis) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <div
          className="rounded-2xl border border-terracotta/45 bg-terracotta/10 p-6"
          role="alert"
        >
          <p className="font-mono text-xs font-medium text-terracotta uppercase">
            UNABLE TO LOAD FEEDBACK
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            {loadError ?? "No feedback data was returned for this session."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRetryLoad}
              className="rounded-full bg-deep-green px-5 py-2.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/practice"
              className="rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activePrompt = analysis.promptText || fallbackQuestion.prompt;
  const resolvedDifficulty = comparison?.sessionDifficulty ?? difficulty ?? null;
  const tryAgainParams = new URLSearchParams({
    category: category.id,
    question: analysis.questionId || fallbackQuestion.id,
    prompt: activePrompt,
    attempt: "2",
  });
  if (sessionId) tryAgainParams.set("sessionId", sessionId);
  if (languageMode) tryAgainParams.set("lang", languageMode);
  if (resolvedDifficulty) tryAgainParams.set("difficulty", resolvedDifficulty);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Demo vs Real Session Banner */}
      {analysis.isDemoData ? (
        <div className="mb-8 rounded-2xl border border-olive/45 bg-olive/12 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-deep-green uppercase">
              ILLUSTRATIVE DEMO FEEDBACK · ATTEMPT 0{analysis.attemptNumber}
            </span>
            {recordedDurationSeconds > 0 && (
              <span className="font-mono text-[11px] text-ink-secondary">
                Your local recording: {recordedDurationSeconds}s
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary sm:text-sm">
            {analysis.demoNotice}
          </p>
        </div>
      ) : (
        <div className="mb-8 rounded-2xl border border-deep-green/30 bg-surface-elevated p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-deep-green uppercase">
              SPEAKING FEEDBACK · ATTEMPT 0{analysis.attemptNumber}
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-secondary">
              {analysis.durationSeconds !== null &&
                analysis.durationSeconds !== undefined && (
                  <span>Duration: {analysis.durationSeconds}s</span>
                )}
              {analysis.detectedLanguage && (
                <span>Detected: {analysis.detectedLanguage}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Question Header */}
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-xs font-medium tracking-[0.16em] text-terracotta uppercase">
            {category.title}
          </span>
          {resolvedDifficulty && (
            <span className="rounded-full border border-olive/35 bg-olive/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-olive uppercase">
              {resolvedDifficulty}
            </span>
          )}
        </div>
        <h1 className="mt-2 font-display text-2xl leading-snug font-semibold tracking-tight text-ink sm:text-3xl">
          &ldquo;{activePrompt}&rdquo;
        </h1>
      </div>

      {/* Main Feedback Grid */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Column: Transcript & Improved Version */}
        <div className="space-y-6 lg:col-span-7">
          {/* Transcript */}
          <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-paper/80 pb-3.5">
              <span className="font-mono text-[11px] font-medium tracking-wider text-olive uppercase">
                {analysis.isDemoData
                  ? "SAMPLE TRANSCRIPT · DEMO"
                  : "YOUR TRANSCRIPT"}
              </span>
              {analysis.isDemoData && (
                <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-ink-secondary">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-xs bg-terracotta/50" />
                    Filler
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-3 border-b-2 border-dashed border-olive" />
                    Repetition
                  </span>
                  <span>[pause]</span>
                </div>
              )}
            </div>

            <p className="mt-5 text-[15px] leading-[1.95] text-ink sm:text-base">
              &ldquo;
              {analysis.transcriptTokens.map((token, idx) => {
                if (token.kind === "filler") {
                  return (
                    <mark
                      key={idx}
                      className="rounded bg-terracotta/18 px-1.5 py-0.5 text-ink underline decoration-terracotta/60 decoration-wavy underline-offset-4"
                    >
                      {token.text}
                    </mark>
                  );
                }
                if (token.kind === "pause") {
                  return (
                    <span
                      key={idx}
                      className="mx-1 inline-flex items-center rounded border border-border-paper bg-bg px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary"
                    >
                      {token.text}
                    </span>
                  );
                }
                if (token.kind === "repetition") {
                  return (
                    <span
                      key={idx}
                      className="border-b-2 border-dashed border-olive pb-0.5"
                    >
                      {token.text}
                    </span>
                  );
                }
                return <span key={idx}>{token.text}</span>;
              })}
              &rdquo;
            </p>
          </section>

          {/* Improved Version */}
          {analysis.improvedAnswer && (
            <section className="rounded-2xl border border-deep-green/35 bg-bg p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium tracking-wider text-deep-green uppercase">
                  {analysis.isDemoData
                    ? "CLEARER VERSION · SAME MEANING (DEMO)"
                    : "SUGGESTED CLEARER VERSION"}
                </span>
                <span className="font-mono text-[10px] text-ink-secondary">
                  KEEPS YOUR VOICE
                </span>
              </div>

              <p className="mt-3 text-base leading-relaxed text-ink">
                &ldquo;{analysis.improvedAnswer}&rdquo;
              </p>
            </section>
          )}
        </div>

        {/* Right Column: Scores / Delivery Snapshot, Strengths & Suggestions */}
        <div className="space-y-6 lg:col-span-5">
          {analysis.scores ? (
            <section className="rounded-2xl border border-border-paper bg-bg-secondary/75 p-6">
              <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-secondary uppercase">
                EVALUATION SCORES
              </span>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {SCORE_ITEMS.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-border-paper bg-surface-elevated p-3"
                  >
                    <span className="font-mono text-[10px] text-ink-secondary uppercase">
                      {item.label}
                    </span>
                    <p
                      className={`mt-1 font-display text-2xl font-semibold ${
                        item.key === "overall" ? "text-deep-green" : "text-ink"
                      }`}
                    >
                      {analysis.scores?.[item.key]}
                    </p>
                  </div>
                ))}
              </div>

              {analysis.speakingPaceLabel && (
                <div className="mt-3 rounded-xl border border-border-paper bg-surface-elevated p-3.5">
                  <span className="font-mono text-[10px] text-ink-secondary uppercase">
                    SPEAKING PACE
                  </span>
                  <p className="mt-1 font-mono text-xs font-medium text-olive">
                    {analysis.speakingPaceLabel}
                  </p>
                </div>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-border-paper bg-bg-secondary/75 p-6">
              <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-ink-secondary uppercase">
                {analysis.isDemoData
                  ? "DELIVERY SNAPSHOT (DEMO)"
                  : "DELIVERY SNAPSHOT"}
              </span>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border-paper bg-surface-elevated p-3.5">
                  <span className="font-mono text-[10px] text-ink-secondary uppercase">
                    FILLER WORDS
                  </span>
                  <p className="mt-1 font-display text-2xl font-semibold text-terracotta">
                    {analysis.fillerCount !== null
                      ? String(analysis.fillerCount).padStart(2, "0")
                      : "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border-paper bg-surface-elevated p-3.5">
                  <span className="font-mono text-[10px] text-ink-secondary uppercase">
                    PAUSES
                  </span>
                  <p className="mt-1 text-xs font-medium text-ink">
                    {analysis.pauseSummary ?? "Not measured"}
                  </p>
                </div>
              </div>

              {analysis.speakingPaceLabel && (
                <div className="mt-3 rounded-xl border border-border-paper bg-surface-elevated p-3.5">
                  <span className="font-mono text-[10px] text-ink-secondary uppercase">
                    SAMPLE SPEAKING PACE
                  </span>
                  <p className="mt-1 font-mono text-sm font-medium text-deep-green">
                    {analysis.speakingPaceLabel}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Clarity Feedback, Strengths & Suggestions */}
          <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              CLARITY FEEDBACK
            </span>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {analysis.clarityFeedback}
            </p>

            {analysis.strengths && analysis.strengths.length > 0 && (
              <>
                <h2 className="mt-5 font-mono text-[10px] font-medium tracking-[0.16em] text-deep-green uppercase">
                  WHAT WORKED WELL
                </h2>
                <ul className="mt-2.5 space-y-2">
                  {analysis.strengths.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-deep-green"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {analysis.suggestions.length > 0 && (
              <>
                <h2 className="mt-5 font-mono text-[10px] font-medium tracking-[0.16em] text-terracotta uppercase">
                  GENTLE SUGGESTIONS
                </h2>
                <ul className="mt-2.5 space-y-2.5">
                  {analysis.suggestions.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-secondary"
                    >
                      <span
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-olive"
                        aria-hidden="true"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Live Speaking Insights & Timeline (non-demo sessions) */}
      {!analysis.isDemoData && (
        <LiveInsightsSection
          liveInsights={analysis.liveInsights}
          durationSeconds={analysis.durationSeconds}
        />
      )}

      {/* Comparison Section */}
      {showComparison && comparison && <AttemptComparison comparison={comparison} />}

      {/* Completion Error */}
      {completeError && (
        <div
          className="mt-6 rounded-xl border border-terracotta/45 bg-terracotta/10 p-4 text-sm text-ink"
          role="alert"
        >
          {completeError}
        </div>
      )}

      {/* Action Bar */}
      <div className="mt-10 flex flex-col items-stretch justify-between gap-4 border-t border-border-paper pt-7 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          {comparison?.sessionStatus !== "completed" && (
            <Link
              href={`/practice/session?${tryAgainParams.toString()}`}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-3.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
            >
              <span>Try Again</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}

          <button
            type="button"
            disabled={completing}
            onClick={() => void handleCompleteAndReturn()}
            className="inline-flex items-center justify-center rounded-full border border-border-paper bg-surface-elevated px-6 py-3.5 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            {completing
              ? "Completing session..."
              : isMockMode || !sessionId || comparison?.sessionStatus === "completed"
                ? "Back to Dashboard"
                : "Complete & Back to Dashboard"}
          </button>
        </div>

        {(isMockMode || Boolean(comparison?.second)) && (
          <button
            type="button"
            onClick={() => setShowComparison((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-full border border-border-paper bg-bg px-4 py-2.5 font-mono text-xs text-ink-secondary transition-colors hover:border-olive hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            {showComparison
              ? isMockMode
                ? "Hide Demo Comparison"
                : "Hide Attempt Comparison"
              : isMockMode
                ? "Compare 1st vs 2nd Attempt (Demo)"
                : "Compare Attempts"}
          </button>
        )}
      </div>
    </div>
  );
}

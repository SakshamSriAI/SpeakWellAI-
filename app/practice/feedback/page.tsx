"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { FeedbackPanel } from "@/components/practice/FeedbackPanel";
import { PracticeHeader } from "@/components/practice/PracticeHeader";

function FeedbackContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const attemptId = searchParams.get("attemptId");
  const category = searchParams.get("category");
  const question = searchParams.get("question");
  const lang = searchParams.get("lang");
  const difficulty = searchParams.get("difficulty");
  const attemptParam = searchParams.get("attempt");
  const durationParam = searchParams.get("duration");

  const attempt = attemptParam === "2" ? 2 : 1;
  const duration = durationParam ? Number.parseInt(durationParam, 10) || 0 : 0;

  return (
    <FeedbackPanel
      sessionId={sessionId}
      attemptId={attemptId}
      categoryId={category}
      questionId={question}
      languageMode={lang}
      difficulty={difficulty}
      attemptNumber={attempt}
      recordedDurationSeconds={duration}
    />
  );
}

export default function PracticeFeedbackPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/practice" backLabel="Dashboard" />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-5xl px-4 py-14 font-mono text-xs text-ink-secondary">
              Loading feedback...
            </div>
          }
        >
          <FeedbackContent />
        </Suspense>
      </main>
    </div>
  );
}

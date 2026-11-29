"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PracticeHeader } from "@/components/practice/PracticeHeader";
import { RecordingStudio } from "@/components/practice/RecordingStudio";

function SessionContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const category = searchParams.get("category");
  const question = searchParams.get("question");
  const prompt = searchParams.get("prompt");
  const lang = searchParams.get("lang");
  const difficulty = searchParams.get("difficulty");
  const attemptParam = searchParams.get("attempt");
  const attempt = attemptParam === "2" ? 2 : 1;

  return (
    <RecordingStudio
      key={`${sessionId ?? "new"}-${category ?? "default"}-${question ?? "default"}-${attempt}`}
      initialSessionId={sessionId}
      initialCategoryId={category}
      initialQuestionId={question}
      initialPromptText={prompt}
      initialLanguageMode={lang}
      initialDifficulty={difficulty}
      initialAttempt={attempt}
    />
  );
}

export default function PracticeSessionPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/practice" backLabel="Dashboard" />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-4xl px-4 py-14 font-mono text-xs text-ink-secondary">
              Opening studio...
            </div>
          }
        >
          <SessionContent />
        </Suspense>
      </main>
    </div>
  );
}

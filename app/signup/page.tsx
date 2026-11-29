"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";
import { PracticeHeader } from "@/components/practice/PracticeHeader";

function SignupContent() {
  const searchParams = useSearchParams();
  return (
    <AuthForm
      mode="signup"
      redirectTo={searchParams.get("next")}
      oauthError={searchParams.get("error")}
    />
  );
}

export default function SignupPage() {
  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      <PracticeHeader backHref="/practice" backLabel="Practice Studio" />
      <main className="flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <Suspense fallback={<div className="mx-auto max-w-md font-mono text-xs text-ink-secondary">Loading...</div>}>
          <SignupContent />
        </Suspense>
      </main>
    </div>
  );
}

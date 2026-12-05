"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { invalidateSessionStatusCache } from "@/components/auth/session-status-cache";
import { ThemeToggle } from "@/components/landing/ThemeToggle";
import { practiceService } from "@/lib/practice/practice-service";
import { PracticeApiError } from "@/types/practice-ui";
import {
  buildOnboardingDraftFromProfile,
  buildStepUpdatePayload,
  CATEGORY_OPTIONS,
  createInitialDraft,
  DIFFICULTY_OPTIONS,
  LANGUAGE_OPTIONS,
  MAX_SPEAKING_GOALS,
  PROFICIENCY_OPTIONS,
  SPEAKING_GOAL_OPTIONS,
  toggleSpeakingGoal,
  type OnboardingDraft,
} from "./onboarding-config";

const TOTAL_STEPS = 5;

const STEP_LABELS = [
  "Welcome",
  "Speaking Goals",
  "Language & Comfort",
  "Practice Style",
  "Ready",
] as const;

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<OnboardingDraft>(createInitialDraft);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [goalNotice, setGoalNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadExistingProfile() {
      setLoadingProfile(true);
      setLoadError(null);
      try {
        const profile = await practiceService.getProfile();
        if (cancelled) return;

        if (profile.onboardingCompleted) {
          router.replace("/progress");
          return;
        }

        setDraft(buildOnboardingDraftFromProfile(profile));
      } catch (err) {
        if (cancelled) return;
        if (err instanceof PracticeApiError && err.status === 401) {
          router.replace("/login?next=/onboarding");
          return;
        }
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load your profile details. You can still continue.",
        );
      } finally {
        if (!cancelled) {
          setLoadingProfile(false);
        }
      }
    }

    void loadExistingProfile();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleToggleGoal = (goal: string) => {
    setSaveError(null);
    const alreadySelected = draft.speakingGoals.some(
      (item) => item.toLowerCase() === goal.toLowerCase(),
    );
    if (!alreadySelected && draft.speakingGoals.length >= MAX_SPEAKING_GOALS) {
      setGoalNotice(`You can choose up to ${MAX_SPEAKING_GOALS} speaking goals.`);
      return;
    }
    setGoalNotice(null);
    setDraft((prev) => ({
      ...prev,
      speakingGoals: toggleSpeakingGoal(prev.speakingGoals, goal),
    }));
  };

  const handleNextStep = async () => {
    if (saving || step >= TOTAL_STEPS) return;
    setSaveError(null);

    if (step === 1 && !draft.displayName.trim()) {
      setSaveError("Please enter your name so we know how to address you.");
      return;
    }

    const payload = buildStepUpdatePayload(step, draft);
    if (!payload) {
      setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
      return;
    }

    setSaving(true);
    try {
      await practiceService.updateProfile(payload);
      invalidateSessionStatusCache();
      setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Unable to save your progress right now. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (saving || step <= 1) return;
    setSaveError(null);
    setGoalNotice(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleCompleteOnboarding = async () => {
    if (saving) return;
    setSaveError(null);
    setSaving(true);

    try {
      const payload = buildStepUpdatePayload(5, draft);
      if (payload) {
        await practiceService.updateProfile(payload);
      }
      invalidateSessionStatusCache();
      router.push("/progress");
      router.refresh();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "We could not finish saving your profile. Please try again.",
      );
      setSaving(false);
    }
  };

  const progressPercent = Math.round((step / TOTAL_STEPS) * 100);
  const selectedCategoryLabel =
    CATEGORY_OPTIONS.find((c) => c.id === draft.preferredCategory)?.label ??
    "Everyday Conversation";
  const selectedLanguageLabel =
    LANGUAGE_OPTIONS.find((l) => l.value === draft.preferredLanguage)?.label ??
    "English (India)";
  const selectedProficiencyLabel =
    PROFICIENCY_OPTIONS.find((p) => p.value === draft.englishProficiencyLevel)
      ?.label ?? "Intermediate";
  const selectedDifficultyLabel =
    DIFFICULTY_OPTIONS.find((d) => d.value === draft.preferredDifficulty)
      ?.label ?? "Beginner";

  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
      {/* Focused Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-border-paper/70 bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep-green"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full border border-olive/45 bg-surface text-deep-green"
              aria-hidden="true"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 12h2M8 7v10M12 4v16M16 8v8M20 11v2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-ink sm:text-lg">
              SpeakWell<span className="text-terracotta">AI</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tracking-wider text-ink-secondary uppercase">
              Step {step} of {TOTAL_STEPS}
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-2xl">
          {/* Progress Bar & Step Dots */}
          <div className="mb-8">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-deep-green transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="mt-3 hidden items-center justify-between sm:flex">
              {STEP_LABELS.map((label, index) => {
                const stepNum = index + 1;
                const active = stepNum === step;
                const completed = stepNum < step;
                return (
                  <span
                    key={label}
                    className={`font-mono text-[11px] tracking-wide uppercase transition-colors ${
                      active
                        ? "font-medium text-deep-green"
                        : completed
                          ? "text-ink"
                          : "text-ink-secondary/65"
                    }`}
                  >
                    0{stepNum} · {label}
                  </span>
                );
              })}
            </div>
          </div>

          {loadingProfile ? (
            <div className="rounded-2xl border border-border-paper bg-surface-elevated p-8 text-center shadow-[0_20px_44px_-22px_var(--paper-shadow)]">
              <p className="font-mono text-xs tracking-widest text-olive uppercase">
                PREPARING YOUR JOURNAL
              </p>
              <p className="mt-3 text-sm text-ink-secondary">
                Loading your profile preferences...
              </p>
            </div>
          ) : (
            <div
              key={step}
              className="animate-enter rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_20px_44px_-22px_var(--paper-shadow)] sm:p-9"
            >
              {loadError && (
                <div
                  className="mb-5 rounded-xl border border-terracotta/45 bg-terracotta/10 p-3.5 text-sm text-ink"
                  role="status"
                >
                  {loadError}
                </div>
              )}

              {saveError && (
                <div
                  className="mb-5 rounded-xl border border-terracotta/55 bg-terracotta/12 p-3.5 text-sm text-ink"
                  role="alert"
                >
                  {saveError}
                </div>
              )}

              {/* STEP 1 — Welcome */}
              {step === 1 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                      WELCOME TO SPEAKWELLAI
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                    Let&apos;s find your voice.
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
                    Tell us a little about yourself. We&apos;ll personalize your
                    speaking practice around what matters to you.
                  </p>

                  <div className="mt-7">
                    <label
                      htmlFor="onboarding-name"
                      className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                    >
                      Your name
                    </label>
                    <input
                      id="onboarding-name"
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      value={draft.displayName}
                      onChange={(e) => {
                        setSaveError(null);
                        setDraft((prev) => ({
                          ...prev,
                          displayName: e.target.value,
                        }));
                      }}
                      placeholder="e.g. Aarav Sharma"
                      className="mt-2 w-full rounded-xl border border-border-paper bg-bg px-4 py-3 text-base text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* STEP 2 — Speaking Goals */}
              {step === 2 && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                        YOUR FOCUS AREAS
                      </span>
                    </div>
                    <span className="rounded-full border border-border-paper bg-bg px-3 py-1 font-mono text-xs text-ink-secondary">
                      {draft.speakingGoals.length} / {MAX_SPEAKING_GOALS} selected
                    </span>
                  </div>

                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    What would you like to get better at?
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    Choose as many as feel relevant right now (up to{" "}
                    {MAX_SPEAKING_GOALS}). You can update these anytime.
                  </p>

                  {goalNotice && (
                    <p
                      className="mt-3 font-mono text-xs text-terracotta"
                      role="status"
                    >
                      {goalNotice}
                    </p>
                  )}

                  <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {SPEAKING_GOAL_OPTIONS.map((goal) => {
                      const selected = draft.speakingGoals.some(
                        (item) => item.toLowerCase() === goal.toLowerCase(),
                      );
                      return (
                        <button
                          key={goal}
                          type="button"
                          onClick={() => handleToggleGoal(goal)}
                          aria-pressed={selected}
                          className={`flex min-h-[46px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer ${
                            selected
                              ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                              : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                          }`}
                        >
                          <span>{goal}</span>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              selected
                                ? "border-deep-green bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                                : "border-border-paper bg-surface-elevated"
                            }`}
                            aria-hidden="true"
                          >
                            {selected && (
                              <svg
                                className="h-3 w-3"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="m5 12 5 5L20 7" />
                              </svg>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 3 — Language & Proficiency */}
              {step === 3 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                      LANGUAGE &amp; COMFORT
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    How comfortable are you with English?
                  </h1>

                  <div className="mt-6">
                    <p className="font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase">
                      Preferred practice language
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {LANGUAGE_OPTIONS.map((option) => {
                        const selected = draft.preferredLanguage === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                preferredLanguage: option.value,
                              }))
                            }
                            aria-pressed={selected}
                            className={`rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer ${
                              selected
                                ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                                : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                            }`}
                          >
                            <div className="text-sm font-semibold text-ink">
                              {option.label}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                              {option.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-7">
                    <p className="font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase">
                      Current comfort level
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {PROFICIENCY_OPTIONS.map((option) => {
                        const selected =
                          draft.englishProficiencyLevel === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                englishProficiencyLevel: option.value,
                              }))
                            }
                            aria-pressed={selected}
                            className={`rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer ${
                              selected
                                ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                                : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                            }`}
                          >
                            <div className="text-sm font-semibold text-ink">
                              {option.label}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                              {option.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4 — Practice Preferences */}
              {step === 4 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                      PRACTICE PREFERENCES
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    How would you like to practise?
                  </h1>

                  <div className="mt-6">
                    <p className="font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase">
                      Preferred difficulty
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      {DIFFICULTY_OPTIONS.map((option) => {
                        const selected =
                          draft.preferredDifficulty === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                preferredDifficulty: option.value,
                              }))
                            }
                            aria-pressed={selected}
                            className={`rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer ${
                              selected
                                ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                                : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                            }`}
                          >
                            <div className="text-sm font-semibold text-ink">
                              {option.label}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                              {option.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-7">
                    <p className="font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase">
                      Primary practice category
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {CATEGORY_OPTIONS.map((option) => {
                        const selected = draft.preferredCategory === option.id;
                        return (
                          <button
                            key={option.backendCategory}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                preferredCategory: option.id,
                              }))
                            }
                            aria-pressed={selected}
                            className={`rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer ${
                              selected
                                ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                                : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                            }`}
                          >
                            <div className="text-sm font-semibold text-ink">
                              {option.label}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                              {option.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 5 — Completion */}
              {step === 5 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
                      ALL SET
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                    Your speaking journey starts here.
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
                    Your practice experience is ready. Let&apos;s get started.
                  </p>

                  <div className="mt-7 rounded-2xl border border-border-paper bg-bg p-5">
                    <p className="font-mono text-[11px] font-medium tracking-wider text-olive uppercase">
                      YOUR PERSONALIZED SETUP
                    </p>
                    <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-ink-secondary">Name</dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {draft.displayName.trim() || "Speaker"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-secondary">
                          Language &amp; Comfort
                        </dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {selectedLanguageLabel} · {selectedProficiencyLabel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-secondary">
                          Primary Focus
                        </dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {selectedCategoryLabel} ({selectedDifficultyLabel})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-secondary">
                          Speaking Goals
                        </dt>
                        <dd className="mt-0.5 font-medium text-ink">
                          {draft.speakingGoals.length > 0
                            ? `${draft.speakingGoals.length} selected`
                            : "Open practice"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-border-paper/70 pt-6">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface disabled:opacity-50 cursor-pointer"
                  >
                    Back
                  </button>
                ) : (
                  <span />
                )}

                {step < TOTAL_STEPS ? (
                  <button
                    type="button"
                    onClick={() => void handleNextStep()}
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-2.5 text-sm font-medium text-[#F3EBDD] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
                  >
                    <span>{saving ? "Saving..." : "Continue"}</span>
                    {!saving && (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCompleteOnboarding()}
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-deep-green px-7 py-3 text-sm font-medium text-[#F3EBDD] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
                  >
                    <span>{saving ? "Finishing setup..." : "Go to Dashboard"}</span>
                    {!saving && (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

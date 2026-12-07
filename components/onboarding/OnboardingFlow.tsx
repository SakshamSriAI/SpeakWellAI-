"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { invalidateSessionStatusCache } from "@/components/auth/session-status-cache";
import { ThemeToggle } from "@/components/landing/ThemeToggle";
import { practiceService } from "@/lib/practice/practice-service";
import type { GeneratedOnboardingQuestion } from "@/lib/services/onboarding-gemini.service";
import type { ApiResponse } from "@/types/api";
import { PracticeApiError } from "@/types/practice-ui";
import {
  buildOnboardingDraftFromProfile,
  buildPersonalizedSummary,
  buildStepUpdatePayload,
  CATEGORY_OPTIONS,
  createInitialDraft,
  DIFFICULTY_OPTIONS,
  inferCategoryFromGoalsAndRole,
  inferResumeStepFromProfile,
  LANGUAGE_OPTIONS,
  MAX_SPEAKING_GOALS,
  PROFESSION_OPTIONS,
  PROFICIENCY_OPTIONS,
  SPEAKING_GOAL_OPTIONS,
  toggleSpeakingGoal,
  TUTORIAL_STEPS,
  type OnboardingDraft,
} from "./onboarding-config";

const TOTAL_STEPS = 6;

const STEP_LABELS = [
  "Welcome",
  "Profession",
  "Goals",
  "Tailored Q&A",
  "Summary",
  "Walkthrough",
] as const;

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<OnboardingDraft>(createInitialDraft);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [generatingQuestions, setGeneratingQuestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [goalNotice, setGoalNotice] = useState<string | null>(null);
  const [tutorialIndex, setTutorialIndex] = useState(0);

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
        setStep(inferResumeStepFromProfile(profile));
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
      setGoalNotice(
        `You can choose up to ${MAX_SPEAKING_GOALS} speaking goals.`,
      );
      return;
    }
    setGoalNotice(null);
    setDraft((prev) => ({
      ...prev,
      speakingGoals: toggleSpeakingGoal(prev.speakingGoals, goal),
    }));
  };

  const handleAddCustomGoal = () => {
    const trimmed = draft.customGoal.trim();
    if (!trimmed) return;
    if (draft.speakingGoals.length >= MAX_SPEAKING_GOALS) {
      setGoalNotice(
        `You can choose up to ${MAX_SPEAKING_GOALS} speaking goals.`,
      );
      return;
    }
    setGoalNotice(null);
    setDraft((prev) => ({
      ...prev,
      speakingGoals: toggleSpeakingGoal(prev.speakingGoals, trimmed),
      customGoal: "",
    }));
  };

  const handleAnswerFollowup = (questionId: string, answer: string) => {
    setDraft((prev) => ({
      ...prev,
      followupQa: prev.followupQa.map((item) =>
        item.id === questionId ? { ...item, answer } : item,
      ),
    }));
  };

  const handleNextStep = async () => {
    if (saving || generatingQuestions || step >= TOTAL_STEPS) return;
    setSaveError(null);

    if (step === 2) {
      if (!draft.profession) {
        setSaveError("Please select what best describes what you currently do.");
        return;
      }
      if (draft.profession === "Other" && !draft.customProfession.trim()) {
        setSaveError("Please enter your role or profession.");
        return;
      }
    }

    if (step === 3 && draft.speakingGoals.length === 0) {
      setSaveError("Please select at least one speaking goal to continue.");
      return;
    }

    setSaving(true);
    try {
      let nextDraft = draft;

      // Step 3 -> Step 4: generate tailored Gemini follow-up questions once if not already cached
      if (step === 3) {
        const inferredCat = inferCategoryFromGoalsAndRole(
          draft.profession,
          draft.speakingGoals,
        );
        nextDraft = { ...draft, preferredCategory: inferredCat };

        if (nextDraft.followupQa.length === 0) {
          setGeneratingQuestions(true);
          try {
            const res = await fetch("/api/onboarding/questions", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                profession: nextDraft.profession,
                customProfession:
                  nextDraft.profession === "Other"
                    ? nextDraft.customProfession.trim() || null
                    : null,
                speakingGoals: nextDraft.speakingGoals,
              }),
            });
            const json = (await res.json()) as ApiResponse<{
              questions: GeneratedOnboardingQuestion[];
            }>;
            if (res.ok && json.success && json.data.questions.length > 0) {
              nextDraft = {
                ...nextDraft,
                followupQa: json.data.questions.map((q) => ({
                  id: q.id,
                  question: q.question,
                  inputType: q.inputType,
                  ...(q.options ? { options: q.options } : {}),
                  answer: "",
                })),
              };
            }
          } catch {
            // Proceed safely; Step 4 still saves and offers summary
          } finally {
            setGeneratingQuestions(false);
          }
        }

        // Persist goals + generated questions together so refresh keeps them
        await practiceService.updateProfile({
          speakingGoals: nextDraft.speakingGoals.slice(0, MAX_SPEAKING_GOALS),
          preferredCategory: nextDraft.preferredCategory,
          ...(nextDraft.followupQa.length > 0
            ? { onboardingFollowupQa: nextDraft.followupQa }
            : {}),
        });
        setDraft(nextDraft);
        setStep(4);
        return;
      }

      // Step 4 -> Step 5: compute personalized summary if empty
      if (step === 4) {
        const summary =
          draft.personalizedSummary.trim() || buildPersonalizedSummary(draft);
        nextDraft = { ...draft, personalizedSummary: summary };
        setDraft(nextDraft);
      }

      const payload = buildStepUpdatePayload(step, nextDraft);
      if (payload) {
        await practiceService.updateProfile(payload);
        invalidateSessionStatusCache();
      }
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
    if (saving || generatingQuestions || step <= 1) return;
    setSaveError(null);
    setGoalNotice(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleCompleteOnboarding = async (skipTutorial = false) => {
    if (saving) return;
    setSaveError(null);
    setSaving(true);

    try {
      const payload = buildStepUpdatePayload(6, draft);
      if (payload) {
        await practiceService.updateProfile({
          ...payload,
          tutorialCompleted: !skipTutorial,
        });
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
  const currentTutorial = TUTORIAL_STEPS[tutorialIndex];

  return (
    <div className="paper-grain min-h-screen flex flex-col bg-bg text-ink">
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
          {/* Progress Bar */}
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
                    className={`font-mono text-[10px] tracking-wide uppercase transition-colors ${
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
                Loading your saved onboarding progress...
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
                    Let&apos;s get to know you.
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
                    Answer a few questions so SpeakWellAI can build a speaking
                    experience around your goals.
                  </p>

                  <div className="mt-7">
                    <label
                      htmlFor="onboarding-name"
                      className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                    >
                      Your name (optional)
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

              {/* STEP 2 — Current Profession */}
              {step === 2 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                      YOUR BACKGROUND
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    What best describes what you currently do?
                  </h1>

                  <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {PROFESSION_OPTIONS.map((role) => {
                      const selected = draft.profession === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => {
                            setSaveError(null);
                            setDraft((prev) => ({
                              ...prev,
                              profession: role,
                              followupQa:
                                prev.profession !== role ? [] : prev.followupQa,
                            }));
                          }}
                          aria-pressed={selected}
                          className={`flex min-h-[46px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-150 cursor-pointer ${
                            selected
                              ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                              : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                          }`}
                        >
                          <span>{role}</span>
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              selected ? "bg-deep-green" : "bg-border-paper"
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>

                  {draft.profession === "Other" && (
                    <div className="mt-5">
                      <label
                        htmlFor="custom-profession"
                        className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                      >
                        Your current role
                      </label>
                      <input
                        id="custom-profession"
                        type="text"
                        maxLength={80}
                        value={draft.customProfession}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            customProfession: e.target.value,
                            followupQa: [],
                          }))
                        }
                        placeholder="e.g. MBA Student, Product Designer, Teacher"
                        className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-4 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3 — User Goals */}
              {step === 3 && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                        YOUR GOALS
                      </span>
                    </div>
                    <span className="rounded-full border border-border-paper bg-bg px-3 py-1 font-mono text-xs text-ink-secondary">
                      {draft.speakingGoals.length} / {MAX_SPEAKING_GOALS} selected
                    </span>
                  </div>

                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    How do you think SpeakWellAI would be able to help you?
                  </h1>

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
                          className={`flex min-h-[46px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all duration-150 cursor-pointer ${
                            selected
                              ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                              : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                          }`}
                        >
                          <span>{goal}</span>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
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

                  {/* Custom Goal ("Other") */}
                  <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.customGoal}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          customGoal: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustomGoal();
                        }
                      }}
                      placeholder="Other goal (e.g. Client demos, IELTS speaking)"
                      className="flex-1 rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomGoal}
                      className="min-h-[42px] rounded-xl border border-border-paper bg-bg px-4 py-2 text-xs font-medium text-ink hover:border-olive cursor-pointer"
                    >
                      Add goal
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 4 — Personalized AI Follow-Up Questions */}
              {step === 4 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-olive uppercase">
                      TAILORED QUESTIONS
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    A quick look at your speaking situations
                  </h1>
                  <p className="mt-2 text-sm text-ink-secondary">
                    Based on your goals, answer what feels relevant—or skip any
                    optional prompt.
                  </p>

                  {draft.followupQa.length === 0 ? (
                    <p className="mt-6 text-sm text-ink-secondary">
                      You&apos;re ready for the next step—click Continue to
                      review your personalized plan.
                    </p>
                  ) : (
                    <div className="mt-6 space-y-6">
                      {draft.followupQa.map((item, idx) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-border-paper bg-bg p-4"
                        >
                          <p className="font-sans text-sm font-medium text-ink">
                            {idx + 1}. {item.question}
                          </p>

                          {item.inputType === "chips" && item.options ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {item.options.map((option) => {
                                const selected = item.answer === option;
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    onClick={() =>
                                      handleAnswerFollowup(
                                        item.id,
                                        selected ? "" : option,
                                      )
                                    }
                                    aria-pressed={selected}
                                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                      selected
                                        ? "border-deep-green bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                                        : "border-border-paper bg-surface-elevated text-ink-secondary hover:border-olive hover:text-ink"
                                    }`}
                                  >
                                    {option}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <input
                              type="text"
                              maxLength={300}
                              value={item.answer}
                              onChange={(e) =>
                                handleAnswerFollowup(item.id, e.target.value)
                              }
                              placeholder="Optional — share a quick note..."
                              className="mt-3 w-full rounded-xl border border-border-paper bg-surface-elevated px-3.5 py-2 text-sm text-ink placeholder:text-ink-secondary/60 focus:border-deep-green focus:outline-none"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 5 — Personalization Summary & Preferences */}
              {step === 5 && (
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
                      PERSONALIZED PROFILE
                    </span>
                  </div>
                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    Review your speaking plan
                  </h1>

                  <div className="mt-5">
                    <label
                      htmlFor="personalized-summary"
                      className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                    >
                      Your personalized summary (editable)
                    </label>
                    <textarea
                      id="personalized-summary"
                      rows={3}
                      maxLength={600}
                      value={draft.personalizedSummary}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          personalizedSummary: e.target.value,
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg p-3.5 text-sm leading-relaxed text-ink focus:border-deep-green focus:outline-none"
                    />
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="summary-language"
                        className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                      >
                        Practice Language
                      </label>
                      <select
                        id="summary-language"
                        value={draft.preferredLanguage}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            preferredLanguage: e.target
                              .value as OnboardingDraft["preferredLanguage"],
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3 py-2 text-sm text-ink focus:border-deep-green focus:outline-none"
                      >
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="summary-proficiency"
                        className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                      >
                        English Comfort
                      </label>
                      <select
                        id="summary-proficiency"
                        value={draft.englishProficiencyLevel}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            englishProficiencyLevel: e.target
                              .value as OnboardingDraft["englishProficiencyLevel"],
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3 py-2 text-sm text-ink focus:border-deep-green focus:outline-none"
                      >
                        {PROFICIENCY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="summary-difficulty"
                        className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                      >
                        Starting Difficulty
                      </label>
                      <select
                        id="summary-difficulty"
                        value={draft.preferredDifficulty}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            preferredDifficulty: e.target
                              .value as OnboardingDraft["preferredDifficulty"],
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3 py-2 text-sm text-ink focus:border-deep-green focus:outline-none"
                      >
                        {DIFFICULTY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="summary-category"
                        className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                      >
                        Primary Focus Area
                      </label>
                      <select
                        id="summary-category"
                        value={draft.preferredCategory}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            preferredCategory: e.target
                              .value as OnboardingDraft["preferredCategory"],
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3 py-2 text-sm text-ink focus:border-deep-green focus:outline-none"
                      >
                        {CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 6 — First-Time Product Tutorial */}
              {step === 6 && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="h-px w-5 bg-terracotta" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-medium tracking-[0.16em] text-deep-green uppercase">
                        QUICK TOUR
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleCompleteOnboarding(true)}
                      className="font-mono text-xs text-ink-secondary underline-offset-4 hover:text-ink hover:underline cursor-pointer"
                    >
                      Skip Tutorial →
                    </button>
                  </div>

                  <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                    How SpeakWellAI works
                  </h1>

                  <div className="mt-5 flex gap-1.5">
                    {TUTORIAL_STEPS.map((item, idx) => (
                      <button
                        key={item.number}
                        type="button"
                        onClick={() => setTutorialIndex(idx)}
                        aria-label={`Tour step ${idx + 1}: ${item.title}`}
                        className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                          idx === tutorialIndex
                            ? "bg-deep-green"
                            : "bg-surface hover:bg-olive/50"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="mt-5 rounded-2xl border border-border-paper bg-bg p-6">
                    <span className="font-mono text-[11px] font-medium tracking-wider text-terracotta uppercase">
                      {currentTutorial.number} {"//"} {currentTutorial.subtitle}
                    </span>
                    <h2 className="mt-2 font-display text-xl font-semibold text-ink">
                      {currentTutorial.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                      {currentTutorial.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between">
                      <button
                        type="button"
                        disabled={tutorialIndex === 0}
                        onClick={() =>
                          setTutorialIndex((i) => Math.max(0, i - 1))
                        }
                        className="font-mono text-xs text-ink-secondary hover:text-ink disabled:opacity-40 cursor-pointer"
                      >
                        ← Previous tip
                      </button>
                      {tutorialIndex < TUTORIAL_STEPS.length - 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTutorialIndex((i) =>
                              Math.min(TUTORIAL_STEPS.length - 1, i + 1),
                            )
                          }
                          className="font-mono text-xs font-medium text-deep-green hover:underline cursor-pointer"
                        >
                          Next tip →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="mt-8 flex items-center justify-between gap-3 border-t border-border-paper/70 pt-6">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    disabled={saving || generatingQuestions}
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
                    disabled={saving || generatingQuestions}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-2.5 text-sm font-medium text-[#F3EBDD] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
                  >
                    <span>
                      {generatingQuestions
                        ? "Personalizing questions..."
                        : saving
                          ? "Saving..."
                          : "Continue"}
                    </span>
                    {!saving && !generatingQuestions && (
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
                    onClick={() => void handleCompleteOnboarding(false)}
                    disabled={saving}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-deep-green px-7 py-3 text-sm font-medium text-[#F3EBDD] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
                  >
                    <span>{saving ? "Finishing setup..." : "Go to Dashboard"}</span>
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { invalidateSessionStatusCache } from "@/components/auth/session-status-cache";
import {
  DIFFICULTY_OPTIONS,
  LANGUAGE_OPTIONS,
  MAX_SPEAKING_GOALS,
  PROFICIENCY_OPTIONS,
  SPEAKING_GOAL_OPTIONS,
  toggleSpeakingGoal,
} from "@/components/onboarding/onboarding-config";
import { practiceService } from "@/lib/practice/practice-service";
import type { EnglishProficiencyLevel } from "@/types/database";
import {
  PracticeApiError,
  type DifficultyLevel,
  type LanguageMode,
  type PracticeCategoryId,
  type UserProfile,
} from "@/types/practice-ui";
import {
  buildProfileEditDraft,
  buildProfileUpdatePayload,
  hasProfileDraftChanges,
  validateProfileEditDraft,
  type ProfileEditDraft,
} from "./profile-helpers";

const CATEGORY_STORAGE_KEY = "speakwell-selected-category";
const LANGUAGE_STORAGE_KEY = "speakwell-selected-language";
const DIFFICULTY_STORAGE_KEY = "speakwell-selected-difficulty";

const LANGUAGE_LABELS: Record<LanguageMode, string> = {
  "en-IN": "English (India)",
  "hi-IN": "Hindi",
  hinglish: "Hinglish (English + Hindi)",
};

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const PROFICIENCY_LABELS: Record<EnglishProficiencyLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  upper_intermediate: "Upper Intermediate",
  advanced: "Advanced",
};

const EMPTY_DRAFT: ProfileEditDraft = {
  displayName: "",
  speakingGoals: [],
  preferredLanguage: "en-IN",
  englishProficiencyLevel: "",
  preferredDifficulty: "beginner",
  preferredCategory: "",
};

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}

export function ProfileView() {
  const router = useRouter();
  const categories = practiceService.getCategories();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileEditDraft>(EMPTY_DRAFT);
  const [goalNotice, setGoalNotice] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Guest local preferences state
  const [guestLanguage, setGuestLanguage] = useState<LanguageMode>("en-IN");
  const [guestDifficulty, setGuestDifficulty] =
    useState<DifficultyLevel>("beginner");
  const [guestCategory, setGuestCategory] = useState<PracticeCategoryId | "">(
    "",
  );
  const [guestSavedMessage, setGuestSavedMessage] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const savedLang = sessionStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (
          savedLang === "en-IN" ||
          savedLang === "hi-IN" ||
          savedLang === "hinglish"
        ) {
          setGuestLanguage(savedLang);
        }
        const savedDiff = sessionStorage.getItem(DIFFICULTY_STORAGE_KEY);
        if (
          savedDiff === "beginner" ||
          savedDiff === "intermediate" ||
          savedDiff === "advanced"
        ) {
          setGuestDifficulty(savedDiff);
        }
        const savedCat = sessionStorage.getItem(CATEGORY_STORAGE_KEY);
        if (savedCat && categories.some((c) => c.id === savedCat)) {
          setGuestCategory(savedCat as PracticeCategoryId);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [categories]);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      await practiceService.ensureGuestSession();
      const loaded = await practiceService.getProfile();
      if (!cancelled) {
        setProfile(loaded);
        setDraft(buildProfileEditDraft(loaded));
        setLoadError(null);
        setLoading(false);
      }
    };

    void run().catch((err: unknown) => {
      if (cancelled) return;
      const msg =
        err instanceof PracticeApiError
          ? err.message
          : "Unable to load your profile right now.";
      setLoadError(msg);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const hasUnsavedChanges = hasProfileDraftChanges(profile, draft);

  const handleCancelEdit = () => {
    if (
      hasUnsavedChanges &&
      typeof window !== "undefined" &&
      !window.confirm("Discard your unsaved profile changes?")
    ) {
      return;
    }
    if (profile) {
      setDraft(buildProfileEditDraft(profile));
    }
    setGoalNotice(null);
    setSaveError(null);
    setEditing(false);
  };

  const handleToggleGoal = (goal: string) => {
    setSaveError(null);
    const exists = draft.speakingGoals.some(
      (item) => item.toLowerCase() === goal.toLowerCase(),
    );
    if (!exists && draft.speakingGoals.length >= MAX_SPEAKING_GOALS) {
      setGoalNotice(`You can select at most ${MAX_SPEAKING_GOALS} speaking goals.`);
      return;
    }
    setGoalNotice(null);
    setDraft((prev) => ({
      ...prev,
      speakingGoals: toggleSpeakingGoal(prev.speakingGoals, goal),
    }));
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !profile || profile.isAnonymous) return;

    const validationError = validateProfileEditDraft(draft);
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const updated = await practiceService.updateProfile(
        buildProfileUpdatePayload(draft),
      );

      setProfile(updated);
      setDraft(buildProfileEditDraft(updated));
      setGoalNotice(null);
      invalidateSessionStatusCache();

      try {
        sessionStorage.setItem(LANGUAGE_STORAGE_KEY, updated.preferredLanguage);
        sessionStorage.setItem(
          DIFFICULTY_STORAGE_KEY,
          updated.preferredDifficulty,
        );
        if (updated.preferredCategory) {
          sessionStorage.setItem(
            CATEGORY_STORAGE_KEY,
            updated.preferredCategory,
          );
        } else {
          sessionStorage.removeItem(CATEGORY_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      setEditing(false);
      setSaveSuccess("Profile, speaking goals, and practice preferences saved.");
      router.refresh();
    } catch (err) {
      setSaveError(
        err instanceof PracticeApiError
          ? err.message
          : "Could not save your profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGuestPreferences = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      sessionStorage.setItem(LANGUAGE_STORAGE_KEY, guestLanguage);
      sessionStorage.setItem(DIFFICULTY_STORAGE_KEY, guestDifficulty);
      if (guestCategory) {
        sessionStorage.setItem(CATEGORY_STORAGE_KEY, guestCategory);
      } else {
        sessionStorage.removeItem(CATEGORY_STORAGE_KEY);
      }
      setGuestSavedMessage(
        "Preferences saved for this guest browser session.",
      );
    } catch {
      setGuestSavedMessage("Unable to save local preferences in this browser.");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 font-mono text-xs text-ink-secondary sm:px-6 lg:px-8">
        Loading your profile...
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div
          className="rounded-2xl border border-terracotta/45 bg-terracotta/10 p-6"
          role="alert"
        >
          <p className="font-mono text-xs font-medium text-terracotta uppercase">
            UNABLE TO LOAD PROFILE
          </p>
          <p className="mt-2 text-sm text-ink">
            {loadError ?? "Profile data is unavailable right now."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError(null);
                setReloadKey((k) => k + 1);
              }}
              className="rounded-full bg-deep-green px-5 py-2.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] cursor-pointer"
            >
              Retry
            </button>
            <Link
              href="/practice"
              className="rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink"
            >
              Back to Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Guest Experience — restricted from registered-account editing
  if (profile.isAnonymous) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="inline-flex items-center gap-2.5">
          <span className="h-px w-6 bg-terracotta" aria-hidden="true" />
          <p className="font-mono text-xs font-medium tracking-[0.18em] text-olive uppercase">
            GUEST PREFERENCES
          </p>
        </div>

        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Practice preferences
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
          You&apos;re practising as a guest. Preferences below are saved for this
          browser session.
        </p>

        {/* Subtle Account Invitation */}
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-olive/45 bg-olive/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[10px] font-medium tracking-wider text-deep-green uppercase">
              ACCOUNT TYPE · GUEST SESSION
            </p>
            <p className="mt-1 text-sm text-ink">
              Create a free account to save your name, speaking goals, and
              history permanently.
            </p>
          </div>
          <Link
            href="/signup?next=/profile"
            className="inline-flex shrink-0 items-center justify-center rounded-full bg-deep-green px-5 py-2.5 text-xs font-medium text-[#F3EBDD] dark:text-[#292720]"
          >
            Create Account
          </Link>
        </div>

        {/* Local Preferences Form */}
        <form
          onSubmit={handleSaveGuestPreferences}
          className="mt-8 space-y-5 rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-8"
        >
          {guestSavedMessage && (
            <div
              className="rounded-xl border border-deep-green/35 bg-deep-green/10 p-3.5 text-sm text-deep-green"
              role="status"
            >
              {guestSavedMessage}
            </div>
          )}

          <div>
            <label
              htmlFor="guest-lang"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Preferred Language
            </label>
            <select
              id="guest-lang"
              value={guestLanguage}
              onChange={(e) => {
                setGuestLanguage(e.target.value as LanguageMode);
                setGuestSavedMessage(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
            >
              <option value="en-IN">English (India)</option>
              <option value="hinglish">Hinglish (English + Hindi)</option>
              <option value="hi-IN">Hindi</option>
            </select>
            <p className="mt-1.5 text-xs text-ink-secondary">
              Uses Deepgram Nova-3: Indian English (`en-IN`), Hindi (`hi`), or
              multilingual English/Hindi code-switching (`hinglish`).
            </p>
          </div>

          <div>
            <label
              htmlFor="guest-diff"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Default Difficulty
            </label>
            <select
              id="guest-diff"
              value={guestDifficulty}
              onChange={(e) => {
                setGuestDifficulty(e.target.value as DifficultyLevel);
                setGuestSavedMessage(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="guest-cat"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Preferred Category (optional)
            </label>
            <select
              id="guest-cat"
              value={guestCategory}
              onChange={(e) => {
                setGuestCategory(e.target.value as PracticeCategoryId | "");
                setGuestSavedMessage(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
            >
              <option value="">No default category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-paper/80 pt-5">
            <Link
              href="/practice"
              className="font-mono text-xs text-ink-secondary hover:text-ink"
            >
              ← Back to Practice Studio
            </Link>
            <button
              type="submit"
              className="rounded-full bg-deep-green px-6 py-2.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] cursor-pointer"
            >
              Save Local Preferences
            </button>
          </div>
        </form>
      </div>
    );
  }

  const preferredCatObj = profile.preferredCategory
    ? categories.find((c) => c.id === profile.preferredCategory)
    : null;
  const savedGoals = profile.speakingGoals ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2.5">
            <span className="h-px w-6 bg-terracotta" aria-hidden="true" />
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-olive uppercase">
              ACCOUNT &amp; PERSONALISATION
            </p>
          </div>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Your Profile
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Manage your account details, speaking goals, and practice defaults.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setSaveSuccess(null);
              setSaveError(null);
              setGoalNotice(null);
              setDraft(buildProfileEditDraft(profile));
              setEditing(true);
            }}
            className="min-h-[42px] rounded-full border border-border-paper bg-surface-elevated px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            Edit Profile
          </button>
        )}
      </div>

      {saveSuccess && (
        <div
          className="mt-6 rounded-2xl border border-deep-green/35 bg-deep-green/10 p-4 text-sm text-deep-green"
          role="status"
        >
          {saveSuccess}
        </div>
      )}

      {saveError && (
        <div
          className="mt-6 rounded-2xl border border-terracotta/45 bg-terracotta/10 p-4 text-sm text-ink"
          role="alert"
        >
          {saveError}
        </div>
      )}

      {!editing ? (
        <div className="animate-enter mt-8 space-y-6">
          {/* Account Overview */}
          <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_14px_32px_-24px_var(--paper-shadow)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-terracotta uppercase">
                ACCOUNT OVERVIEW
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-deep-green/35 bg-deep-green/10 px-3 py-1 font-mono text-[11px] font-medium text-deep-green">
                <span className="h-1.5 w-1.5 rounded-full bg-deep-green" />
                Registered Account
              </span>
            </div>

            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Display Name
                </dt>
                <dd className="mt-1 font-display text-lg font-medium text-ink">
                  {profile.displayName || "Not set"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Email Address
                </dt>
                <dd className="mt-1 truncate text-sm text-ink">
                  {profile.email || "Unavailable"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Profile Status
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {profile.onboardingCompleted ? "Active · Onboarded" : "Registered"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Member Since
                </dt>
                <dd className="mt-1 font-mono text-sm text-ink">
                  {formatDate(profile.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Speaking Profile */}
          <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_14px_32px_-24px_var(--paper-shadow)] sm:p-8">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              SPEAKING PROFILE
            </span>

            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Preferred Language
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {LANGUAGE_LABELS[profile.preferredLanguage]}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  English Proficiency
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {profile.englishProficiencyLevel
                    ? PROFICIENCY_LABELS[profile.englishProficiencyLevel]
                    : "Not specified"}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-border-paper/70 pt-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-ink-secondary uppercase">
                  Speaking Goals
                </span>
                <span className="font-mono text-[11px] text-ink-secondary">
                  {savedGoals.length} / {MAX_SPEAKING_GOALS}
                </span>
              </div>

              {savedGoals.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {savedGoals.map((goal) => (
                    <span
                      key={goal}
                      className="rounded-full border border-border-paper bg-bg px-3.5 py-1.5 text-xs font-medium text-ink"
                    >
                      {goal}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-ink-secondary">
                  No speaking goals selected yet. Click Edit Profile to choose up
                  to {MAX_SPEAKING_GOALS} focus areas.
                </p>
              )}
            </div>
          </section>

          {/* Practice Preferences */}
          <section className="rounded-2xl border border-border-paper bg-bg-secondary/65 p-6 sm:p-8">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              PRACTICE PREFERENCES
            </span>

            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Default Difficulty
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {DIFFICULTY_LABELS[profile.preferredDifficulty]}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Preferred Category
                </dt>
                <dd className="mt-1 text-sm font-medium text-ink">
                  {preferredCatObj ? preferredCatObj.title : "No default"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="animate-enter mt-8 space-y-8 rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_18px_40px_-24px_var(--paper-shadow)] sm:p-8"
        >
          {/* Personal Information */}
          <div className="space-y-4">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-terracotta uppercase">
              PERSONAL INFORMATION
            </span>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  maxLength={80}
                  value={draft.displayName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, displayName: e.target.value }))
                  }
                  placeholder="Your name"
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  Email Address (read-only)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  readOnly
                  disabled
                  value={profile.email ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-surface/60 px-3.5 py-2.5 text-sm text-ink-secondary opacity-85"
                />
              </div>
            </div>
          </div>

          {/* Speaking Profile */}
          <div className="space-y-5 border-t border-border-paper/70 pt-6">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              SPEAKING PROFILE
            </span>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase">
                  Speaking Goals
                </span>
                <span className="rounded-full border border-border-paper bg-bg px-3 py-0.5 font-mono text-[11px] text-ink-secondary">
                  {draft.speakingGoals.length} / {MAX_SPEAKING_GOALS} selected
                </span>
              </div>

              {goalNotice && (
                <p
                  className="mt-2 font-mono text-xs text-terracotta"
                  role="status"
                >
                  {goalNotice}
                </p>
              )}

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
                      className={`flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green cursor-pointer sm:text-sm ${
                        selected
                          ? "border-deep-green bg-deep-green/10 text-ink shadow-xs"
                          : "border-border-paper bg-bg text-ink-secondary hover:border-olive hover:text-ink"
                      }`}
                    >
                      <span>{goal}</span>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? "border-deep-green bg-deep-green text-[#F3EBDD] dark:text-[#292720]"
                            : "border-border-paper bg-surface-elevated"
                        }`}
                        aria-hidden="true"
                      >
                        {selected && (
                          <svg
                            className="h-2.5 w-2.5"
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-language"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  Preferred Language
                </label>
                <select
                  id="profile-language"
                  value={draft.preferredLanguage}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      preferredLanguage: e.target.value as LanguageMode,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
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
                  htmlFor="profile-proficiency"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  English Proficiency
                </label>
                <select
                  id="profile-proficiency"
                  value={draft.englishProficiencyLevel}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      englishProficiencyLevel: e.target.value as
                        | EnglishProficiencyLevel
                        | "",
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
                >
                  <option value="">Not specified</option>
                  {PROFICIENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Practice Preferences */}
          <div className="space-y-4 border-t border-border-paper/70 pt-6">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              PRACTICE PREFERENCES
            </span>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-difficulty"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  Default Difficulty
                </label>
                <select
                  id="profile-difficulty"
                  value={draft.preferredDifficulty}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      preferredDifficulty: e.target.value as DifficultyLevel,
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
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
                  htmlFor="profile-category"
                  className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
                >
                  Preferred Practice Category
                </label>
                <select
                  id="profile-category"
                  value={draft.preferredCategory}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      preferredCategory: e.target.value as
                        | PracticeCategoryId
                        | "",
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
                >
                  <option value="">No default category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-paper/80 pt-5">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancelEdit}
              className="min-h-[42px] rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] rounded-full bg-deep-green px-6 py-2.5 text-sm font-medium text-[#F3EBDD] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 dark:text-[#292720] cursor-pointer"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

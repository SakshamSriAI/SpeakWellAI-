"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { practiceService } from "@/lib/practice/practice-service";
import {
  PracticeApiError,
  type DifficultyLevel,
  type LanguageMode,
  type PracticeCategoryId,
  type UserProfile,
} from "@/types/practice-ui";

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
  const [draftName, setDraftName] = useState("");
  const [draftLanguage, setDraftLanguage] = useState<LanguageMode>("en-IN");
  const [draftDifficulty, setDraftDifficulty] =
    useState<DifficultyLevel>("beginner");
  const [draftCategory, setDraftCategory] = useState<PracticeCategoryId | "">(
    "",
  );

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
        setDraftName(loaded.displayName ?? "");
        setDraftLanguage(loaded.preferredLanguage);
        setDraftDifficulty(loaded.preferredDifficulty);
        setDraftCategory(loaded.preferredCategory ?? "");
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

  const hasUnsavedChanges =
    profile !== null &&
    (draftName.trim() !== (profile.displayName ?? "") ||
      draftLanguage !== profile.preferredLanguage ||
      draftDifficulty !== profile.preferredDifficulty ||
      (draftCategory || null) !== profile.preferredCategory);

  const handleCancelEdit = () => {
    if (
      hasUnsavedChanges &&
      typeof window !== "undefined" &&
      !window.confirm("Discard your unsaved profile changes?")
    ) {
      return;
    }
    if (profile) {
      setDraftName(profile.displayName ?? "");
      setDraftLanguage(profile.preferredLanguage);
      setDraftDifficulty(profile.preferredDifficulty);
      setDraftCategory(profile.preferredCategory ?? "");
    }
    setSaveError(null);
    setEditing(false);
  };

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !profile) return;

    const trimmedName = draftName.trim();
    if (trimmedName.length > 80) {
      setSaveError("Display name cannot exceed 80 characters.");
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const updated = await practiceService.updateProfile({
        displayName: trimmedName.length > 0 ? trimmedName : null,
        preferredLanguage: draftLanguage,
        preferredDifficulty: draftDifficulty,
        preferredCategory: draftCategory || null,
      });

      setProfile(updated);
      setDraftName(updated.displayName ?? "");
      setDraftLanguage(updated.preferredLanguage);
      setDraftDifficulty(updated.preferredDifficulty);
      setDraftCategory(updated.preferredCategory ?? "");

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
        }
      } catch {
        // Ignore storage errors
      }

      setEditing(false);
      setSaveSuccess("Profile and practice preferences saved.");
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
      <div className="mx-auto max-w-3xl px-4 py-14 font-mono text-xs text-ink-secondary sm:px-6 lg:px-8">
        Loading your profile...
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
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

  // Guest Experience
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
              Create a free account to save your name, preferences, and speaking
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

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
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
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => {
              setSaveSuccess(null);
              setSaveError(null);
              setEditing(true);
            }}
            className="rounded-full border border-border-paper bg-surface-elevated px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive hover:bg-surface cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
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
        <div className="mt-8 space-y-6">
          {/* Account Details */}
          <section className="rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-8">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-terracotta uppercase">
              ACCOUNT DETAILS
            </span>

            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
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
                <dd className="mt-1 text-sm text-ink">
                  {profile.email || "Unavailable"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[11px] text-ink-secondary uppercase">
                  Account Type
                </dt>
                <dd className="mt-1 inline-flex items-center rounded-full border border-deep-green/35 bg-deep-green/10 px-2.5 py-0.5 font-mono text-xs font-medium text-deep-green">
                  Registered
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

          {/* Saved Practice Preferences */}
          <section className="rounded-2xl border border-border-paper bg-bg-secondary/65 p-6 sm:p-8">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-olive uppercase">
              PRACTICE PREFERENCES
            </span>

            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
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
          className="mt-8 space-y-5 rounded-2xl border border-border-paper bg-surface-elevated p-6 sm:p-8"
        >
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
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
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

          <div>
            <label
              htmlFor="profile-language"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Preferred Language
            </label>
            <select
              id="profile-language"
              value={draftLanguage}
              onChange={(e) => setDraftLanguage(e.target.value as LanguageMode)}
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
            >
              <option value="en-IN">English (India)</option>
              <option value="hinglish">Hinglish (English + Hindi)</option>
              <option value="hi-IN">Hindi</option>
            </select>
            <p className="mt-1.5 text-xs text-ink-secondary">
              Sets your default transcription mode in Deepgram Nova-3 (`en-IN`
              for Indian English, `hi` for Hindi, or multilingual `en`/`hi`
              code-switching for Hinglish).
            </p>
          </div>

          <div>
            <label
              htmlFor="profile-difficulty"
              className="block font-mono text-[11px] font-medium tracking-wider text-ink-secondary uppercase"
            >
              Default Difficulty
            </label>
            <select
              id="profile-difficulty"
              value={draftDifficulty}
              onChange={(e) =>
                setDraftDifficulty(e.target.value as DifficultyLevel)
              }
              className="mt-1.5 w-full rounded-xl border border-border-paper bg-bg px-3.5 py-2.5 text-sm text-ink focus:border-deep-green focus:outline-none"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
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
              value={draftCategory}
              onChange={(e) =>
                setDraftCategory(e.target.value as PracticeCategoryId | "")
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

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-paper/80 pt-5">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancelEdit}
              className="rounded-full border border-border-paper bg-bg px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-olive cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-deep-green px-6 py-2.5 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

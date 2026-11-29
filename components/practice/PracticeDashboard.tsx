"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { practiceService } from "@/lib/practice/practice-service";
import {
  PracticeApiError,
  type DifficultyLevel,
  type LanguageMode,
  type PracticeCategoryId,
  type PracticeQuestion,
  type PracticeSessionListItem,
} from "@/types/practice-ui";
import { DifficultySelector } from "./DifficultySelector";
import { PracticeCategoryCard } from "./PracticeCategoryCard";
import { RecentSessions } from "./RecentSessions";

const CATEGORY_STORAGE_KEY = "speakwell-selected-category";
const LANGUAGE_STORAGE_KEY = "speakwell-selected-language";
const DIFFICULTY_STORAGE_KEY = "speakwell-selected-difficulty";

const LANGUAGE_OPTIONS: { value: LanguageMode; label: string }[] = [
  { value: "en-IN", label: "English (IN)" },
  { value: "hinglish", label: "Hinglish" },
  { value: "hi-IN", label: "Hindi" },
];

export function PracticeDashboard() {
  const router = useRouter();
  const categories = practiceService.getCategories();
  const fallbackRecommended = practiceService.getRecommendedQuestion();
  const isMockMode = practiceService.mode === "mock";

  const [selectedCategoryId, setSelectedCategoryId] =
    useState<PracticeCategoryId>("hr-interview");
  const [languageMode, setLanguageMode] = useState<LanguageMode>("en-IN");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("beginner");
  const [storageReady, setStorageReady] = useState(false);

  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [questionsReloadKey, setQuestionsReloadKey] = useState(0);

  const [sessions, setSessions] = useState<PracticeSessionListItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionsReloadKey, setSessionsReloadKey] = useState(0);

  const [startingSession, setStartingSession] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      let hasLocalCat = false;
      let hasLocalLang = false;
      let hasLocalDiff = false;

      try {
        const savedCategory = sessionStorage.getItem(CATEGORY_STORAGE_KEY);
        if (savedCategory && categories.some((c) => c.id === savedCategory)) {
          setSelectedCategoryId(savedCategory as PracticeCategoryId);
          hasLocalCat = true;
        }
        const savedLang = sessionStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (
          savedLang === "en-IN" ||
          savedLang === "hi-IN" ||
          savedLang === "hinglish"
        ) {
          setLanguageMode(savedLang);
          hasLocalLang = true;
        }
        const savedDiff = sessionStorage.getItem(DIFFICULTY_STORAGE_KEY);
        if (
          savedDiff === "beginner" ||
          savedDiff === "intermediate" ||
          savedDiff === "advanced"
        ) {
          setDifficulty(savedDiff);
          hasLocalDiff = true;
        }
      } catch {
        // Ignore storage errors
      }

      if (practiceService.mode === "api") {
        try {
          await practiceService.ensureGuestSession();
          const profile = await practiceService.getProfile();
          if (!cancelled && !profile.isAnonymous) {
            if (!hasLocalLang) {
              setLanguageMode(profile.preferredLanguage);
            }
            if (!hasLocalDiff) {
              setDifficulty(profile.preferredDifficulty);
            }
            if (!hasLocalCat && profile.preferredCategory) {
              setSelectedCategoryId(profile.preferredCategory);
            }
          }
        } catch {
          // Non-fatal: fall back to defaults and let question loader surface session errors
        }
      }

      if (!cancelled) {
        setStorageReady(true);
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, [categories]);

  useEffect(() => {
    if (!storageReady) return;
    let cancelled = false;

    const run = async () => {
      await practiceService.ensureGuestSession();
      const fetched = await practiceService.fetchQuestions(
        selectedCategoryId,
        languageMode,
        difficulty,
      );
      if (!cancelled) {
        setQuestions(fetched);
        setQuestionsError(null);
        setLoadingQuestions(false);
      }
    };

    void run().catch((err: unknown) => {
      if (cancelled) return;
      let message = "Unable to load practice questions right now.";
      if (err instanceof PracticeApiError) {
        message =
          err.code === "RATE_LIMITED" && err.retryAfterSeconds
            ? `Too many requests. Please wait ${err.retryAfterSeconds} seconds and click Retry.`
            : err.message;
      }
      setQuestionsError(message);
      setQuestions([]);
      setLoadingQuestions(false);
    });

    return () => {
      cancelled = true;
    };
  }, [storageReady, selectedCategoryId, languageMode, difficulty, questionsReloadKey]);

  useEffect(() => {
    if (!storageReady) return;
    let cancelled = false;

    const run = async () => {
      await practiceService.ensureGuestSession();
      const history = await practiceService.listSessions(6);
      if (!cancelled) {
        setSessions(history);
        setSessionsError(null);
        setLoadingSessions(false);
      }
    };

    void run().catch((err: unknown) => {
      if (cancelled) return;
      let message = "Unable to load your recent sessions right now.";
      if (err instanceof PracticeApiError) {
        message =
          err.code === "RATE_LIMITED" && err.retryAfterSeconds
            ? `Too many requests. Please wait ${err.retryAfterSeconds} seconds and click Retry.`
            : err.message;
      }
      setSessionsError(message);
      setSessions([]);
      setLoadingSessions(false);
    });

    return () => {
      cancelled = true;
    };
  }, [storageReady, sessionsReloadKey]);

  const handleRetryQuestions = () => {
    setLoadingQuestions(true);
    setQuestionsError(null);
    setQuestionsReloadKey((k) => k + 1);
  };

  const handleRetrySessions = () => {
    setLoadingSessions(true);
    setSessionsError(null);
    setSessionsReloadKey((k) => k + 1);
  };

  const handleSelectCategory = (id: PracticeCategoryId) => {
    setSelectedCategoryId(id);
    setLoadingQuestions(true);
    setQuestionsError(null);
    setStartError(null);
    try {
      sessionStorage.setItem(CATEGORY_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectLanguage = (lang: LanguageMode) => {
    setLanguageMode(lang);
    setLoadingQuestions(true);
    setQuestionsError(null);
    try {
      sessionStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectDifficulty = (nextDifficulty: DifficultyLevel) => {
    setDifficulty(nextDifficulty);
    setLoadingQuestions(true);
    setQuestionsError(null);
    setStartError(null);
    try {
      sessionStorage.setItem(DIFFICULTY_STORAGE_KEY, nextDifficulty);
    } catch {
      // Ignore storage errors
    }
  };

  const handleStartPractice = async (
    categoryId: PracticeCategoryId,
    explicitQuestion?: PracticeQuestion | null,
  ) => {
    if (startingSession) return;
    setStartingSession(true);
    setStartError(null);

    try {
      const sessionRes = await practiceService.startSession({
        categoryId,
        languageMode,
        difficulty,
      });

      const chosenQuestion =
        explicitQuestion ??
        questions[0] ??
        sessionRes.suggestedQuestion;

      const resolvedDifficulty =
        sessionRes.difficulty ?? difficulty;

      const params = new URLSearchParams({
        sessionId: sessionRes.sessionId,
        category: categoryId,
        lang: languageMode,
        difficulty: resolvedDifficulty,
        attempt: "1",
      });
      if (chosenQuestion?.id) {
        params.set("question", chosenQuestion.id);
      }
      if (chosenQuestion?.prompt) {
        params.set("prompt", chosenQuestion.prompt);
      }

      router.push(`/practice/session?${params.toString()}`);
      setStartingSession(false);
    } catch (err) {
      const message =
        err instanceof PracticeApiError
          ? err.message
          : "Could not start a practice session. Please try again.";
      setStartError(message);
      setStartingSession(false);
    }
  };

  const selectedCategory =
    categories.find((c) => c.id === selectedCategoryId) ?? categories[0];
  const leadQuestion = questions[0] ?? null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      {/* Studio Greeting */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2.5">
            <span className="h-px w-6 bg-terracotta" aria-hidden="true" />
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-olive uppercase">
              PRIVATE SPEAKING STUDIO
            </p>
            {isMockMode && (
              <span className="rounded-full border border-terracotta/40 bg-terracotta/12 px-2.5 py-0.5 font-mono text-[10px] font-medium text-terracotta uppercase">
                DEMO MODE
              </span>
            )}
          </div>

          <h1 className="mt-4 font-display text-3xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
            Let&apos;s find your voice.
          </h1>

          <p className="mt-3 text-base leading-relaxed text-ink-secondary sm:text-lg">
            Choose a situation and start practising. There&apos;s no pressure to get everything
            right.
          </p>
        </div>

        {/* Language Mode Selector */}
        <div className="shrink-0">
          <p className="mb-1.5 font-mono text-[10px] tracking-wider text-ink-secondary uppercase">
            SPEAKING LANGUAGE
          </p>
          <div
            className="inline-flex rounded-full border border-border-paper bg-surface-elevated p-1"
            role="group"
            aria-label="Select speaking language"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = languageMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectLanguage(opt.value)}
                  aria-pressed={active}
                  className={`rounded-full px-3 py-1.5 font-mono text-[11px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green ${
                    active
                      ? "bg-deep-green text-[#F3EBDD] dark:text-[#292720] font-medium"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* API Error Banner */}
      {(questionsError || startError) && (
        <div
          className="mt-6 flex flex-col gap-3 rounded-2xl border border-terracotta/45 bg-terracotta/10 p-4 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <p className="text-sm text-ink">{startError ?? questionsError}</p>
          {questionsError && (
            <button
              type="button"
              onClick={handleRetryQuestions}
              className="shrink-0 rounded-full border border-border-paper bg-bg px-4 py-1.5 font-mono text-xs text-ink hover:border-olive cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* 6-Category Selection Grid */}
      <section className="mt-10" aria-label="Practice situations">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <PracticeCategoryCard
              key={category.id}
              category={category}
              selected={category.id === selectedCategoryId}
              onSelect={handleSelectCategory}
            />
          ))}
        </div>

        <DifficultySelector value={difficulty} onChange={handleSelectDifficulty} />

        {/* Selected Situation Quick-Launch Bar */}
        <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-dashed border-olive/55 bg-olive/10 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <span className="font-mono text-[10px] font-medium tracking-[0.16em] text-deep-green uppercase">
              SELECTED SITUATION · {selectedCategory.title} · {difficulty}
            </span>
            {loadingQuestions ? (
              <p className="mt-1.5 font-mono text-xs text-ink-secondary">
                Loading prompts...
              </p>
            ) : leadQuestion ? (
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                First prompt: &ldquo;{leadQuestion.prompt}&rdquo;
              </p>
            ) : (
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                {questionsError
                  ? "Prompts unavailable right now."
                  : "No pre-seeded prompts found for this filter—you can still start a session."}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={startingSession}
            onClick={() => void handleStartPractice(selectedCategoryId, leadQuestion)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-deep-green px-6 py-3 text-sm font-medium text-[#F3EBDD] dark:text-[#292720] shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:opacity-95 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            <span>{startingSession ? "Starting..." : "Start Practising"}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* Recommended Practice Question */}
      <section
        className="mt-8 rounded-2xl border border-border-paper bg-surface-elevated p-6 shadow-[0_16px_36px_-20px_var(--paper-shadow)] sm:p-8"
        aria-label="Recommended practice question"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-terracotta/35 bg-terracotta/12 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-terracotta uppercase">
                RECOMMENDED QUESTION
              </span>
              <span className="font-mono text-[11px] text-ink-secondary">
                HR INTERVIEW · ~1 MIN
              </span>
            </div>

            <h2 className="mt-3 font-display text-xl leading-snug font-semibold text-ink sm:text-2xl">
              &ldquo;{fallbackRecommended.prompt}&rdquo;
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Answer in English, Hindi or Hinglish. Your voice and accent belong here—focus on
              expressing your thought clearly, not sounding like someone else.
            </p>
          </div>

          <button
            type="button"
            disabled={startingSession}
            onClick={() =>
              void handleStartPractice(
                fallbackRecommended.categoryId,
                fallbackRecommended,
              )
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-deep-green bg-bg px-6 py-3 text-sm font-medium text-deep-green transition-colors hover:bg-deep-green hover:text-[#F3EBDD] dark:hover:text-[#292720] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep-green"
          >
            <span>{startingSession ? "Starting..." : "Start Practising"}</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      {/* Recent Sessions Journal */}
      <RecentSessions
        sessions={sessions}
        loading={loadingSessions}
        error={sessionsError}
        isMockMode={isMockMode}
        onRetry={handleRetrySessions}
      />
    </div>
  );
}

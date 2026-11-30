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
import { PracticeStudioHero } from "./PracticeStudioHero";
import { RecentSessions } from "./RecentSessions";
import { RecommendedQuestionCard } from "./RecommendedQuestionCard";
import { SelectedPracticeBanner } from "./SelectedPracticeBanner";

const CATEGORY_STORAGE_KEY = "speakwell-selected-category";
const LANGUAGE_STORAGE_KEY = "speakwell-selected-language";
const DIFFICULTY_STORAGE_KEY = "speakwell-selected-difficulty";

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
  }, [
    storageReady,
    selectedCategoryId,
    languageMode,
    difficulty,
    questionsReloadKey,
  ]);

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
        explicitQuestion ?? questions[0] ?? sessionRes.suggestedQuestion;

      const resolvedDifficulty = sessionRes.difficulty ?? difficulty;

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
  const recommendedCategory =
    categories.find((c) => c.id === fallbackRecommended.categoryId) ??
    categories[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      {/* A. Studio Hero */}
      <PracticeStudioHero
        languageMode={languageMode}
        onSelectLanguage={handleSelectLanguage}
        isMockMode={isMockMode}
      />

      {/* API Error Banner */}
      {(questionsError || startError) && (
        <div
          className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#A15C25]/35 bg-[#F7EDE2] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-terracotta/45 dark:bg-terracotta/10"
          role="alert"
        >
          <p className="text-sm text-[#161917] dark:text-ink">
            {startError ?? questionsError}
          </p>
          {questionsError && (
            <button
              type="button"
              onClick={handleRetryQuestions}
              className="shrink-0 rounded-full border border-[#E8E1D5] bg-[#FCFAF6] px-4 py-1.5 font-mono text-xs text-[#161917] hover:border-[#134E43] cursor-pointer dark:border-border-paper dark:bg-bg dark:text-ink dark:hover:border-olive"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* B. Recommended Practice Question */}
      <RecommendedQuestionCard
        question={fallbackRecommended}
        categoryTitle={recommendedCategory.title}
        starting={startingSession}
        onStart={() =>
          void handleStartPractice(
            fallbackRecommended.categoryId,
            fallbackRecommended,
          )
        }
      />

      {/* C. Main Content Grid: Situations (8 cols) + Difficulty (4 cols) + Banner (8 cols below situations) */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        {/* Left Column — Practice Situations */}
        <section
          className="lg:col-span-8 lg:row-start-1"
          aria-label="Practice situations"
        >
          <h2 className="mb-4 font-display text-xl font-semibold tracking-tight text-[#161917] dark:text-ink">
            Practice situations
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((category) => (
              <PracticeCategoryCard
                key={category.id}
                category={category}
                selected={category.id === selectedCategoryId}
                onSelect={handleSelectCategory}
              />
            ))}
          </div>
        </section>

        {/* Right Column — Difficulty Selector */}
        <div className="lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1">
          <DifficultySelector
            value={difficulty}
            onChange={handleSelectDifficulty}
          />
        </div>

        {/* Selected Situation Banner (flows after Difficulty on mobile, sits under Situations on desktop) */}
        <div className="lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <SelectedPracticeBanner
            categoryTitle={selectedCategory.title}
            difficulty={difficulty}
            leadQuestion={leadQuestion}
            loadingQuestions={loadingQuestions}
            questionsError={questionsError}
            starting={startingSession}
            onStart={() =>
              void handleStartPractice(selectedCategoryId, leadQuestion)
            }
          />
        </div>
      </div>

      {/* D. Speaking Journal */}
      <RecentSessions
        sessions={sessions}
        loading={loadingSessions}
        error={sessionsError}
        isMockMode={isMockMode}
        onRetry={handleRetrySessions}
        onStartPractice={() =>
          void handleStartPractice(selectedCategoryId, leadQuestion)
        }
        startingSession={startingSession}
      />
    </div>
  );
}

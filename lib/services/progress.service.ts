import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeLiveInsightsSummary } from "@/lib/services/live-insights.service";
import type {
  ProgressCategoryBreakdownItem,
  ProgressDashboardData,
  ProgressDeliveryMetrics,
  ProgressDifficultyBreakdownItem,
  ProgressInsightFrequency,
  ProgressNextFocusItem,
  ProgressRecentActivityItem,
  ProgressSkillAverage,
  ProgressSkillKey,
  ProgressTrendPoint,
} from "@/types/api";
import type {
  Database,
  PracticeAttemptRow,
  PracticeCategory,
  PracticeSessionRow,
  QuestionDifficulty,
  SpeakingEvaluationRow,
} from "@/types/database";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";

const PRACTICE_CATEGORIES: PracticeCategory[] = [
  "technical_interview",
  "hr_interview",
  "college_viva",
  "presentation",
  "workplace_communication",
  "everyday_conversation",
];

type SessionProgressRow = Pick<
  PracticeSessionRow,
  "id" | "category" | "difficulty" | "status" | "started_at" | "completed_at"
>;

type AttemptProgressRow = Pick<
  PracticeAttemptRow,
  "id" | "session_id" | "attempt_number" | "duration_seconds" | "created_at"
> & {
  live_insights?: Record<string, unknown> | null;
};

type EvaluationProgressRow = Pick<
  SpeakingEvaluationRow,
  | "id"
  | "attempt_id"
  | "overall_score"
  | "confidence_score"
  | "clarity_score"
  | "grammar_score"
  | "fluency_score"
  | "vocabulary_score"
  | "strengths"
  | "improvement_suggestions"
  | "created_at"
>;

const SKILL_DEFINITIONS: Array<{
  key: ProgressSkillKey;
  label: string;
  field: keyof Pick<
    EvaluationProgressRow,
    | "confidence_score"
    | "clarity_score"
    | "grammar_score"
    | "fluency_score"
    | "vocabulary_score"
  >;
  recommendedCategory: PracticeCategory;
  coachingTip: string;
}> = [
  {
    key: "confidence",
    label: "Confidence",
    field: "confidence_score",
    recommendedCategory: "hr_interview",
    coachingTip:
      "Lead with a clear opening sentence and steady pacing on familiar introduction prompts.",
  },
  {
    key: "clarity",
    label: "Clarity",
    field: "clarity_score",
    recommendedCategory: "technical_interview",
    coachingTip:
      "Structure your answer into two or three short points so each idea lands cleanly.",
  },
  {
    key: "grammar",
    label: "Grammar",
    field: "grammar_score",
    recommendedCategory: "workplace_communication",
    coachingTip:
      "Keep sentences concise and watch tense consistency when describing past projects or updates.",
  },
  {
    key: "fluency",
    label: "Fluency",
    field: "fluency_score",
    recommendedCategory: "everyday_conversation",
    coachingTip:
      "Practice speaking in smooth phrases without rushing, pausing briefly between thoughts.",
  },
  {
    key: "vocabulary",
    label: "Vocabulary",
    field: "vocabulary_score",
    recommendedCategory: "presentation",
    coachingTip:
      "Swap repeated generic words for one or two precise examples when explaining your viewpoint.",
  },
];

const DIFFICULTY_ORDER: QuestionDifficulty[] = [
  "beginner",
  "intermediate",
  "advanced",
];

function isValidScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

/**
 * Converts an ISO timestamp into a local calendar date (`YYYY-MM-DD`)
 * using `Date.prototype.getTimezoneOffset()` semantics (`UTC - local` in minutes).
 */
export function toLocalDateKey(
  isoTimestamp: string | Date,
  tzOffsetMinutes = 0,
): string {
  const date =
    isoTimestamp instanceof Date ? isoTimestamp : new Date(isoTimestamp);
  const utcMs = date.getTime();
  if (!Number.isFinite(utcMs)) {
    return "1970-01-01";
  }
  const safeOffset = Number.isFinite(tzOffsetMinutes)
    ? Math.max(-840, Math.min(840, Math.trunc(tzOffsetMinutes)))
    : 0;
  const localDate = new Date(utcMs - safeOffset * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function dayNumberFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function computePracticeStreaks(
  uniqueSortedLocalDates: string[],
  todayLocalDate: string,
): { currentStreakDays: number; bestStreakDays: number } {
  if (uniqueSortedLocalDates.length === 0) {
    return { currentStreakDays: 0, bestStreakDays: 0 };
  }

  const dayNumbers = uniqueSortedLocalDates.map(dayNumberFromDateKey);
  let bestStreakDays = 1;
  let running = 1;

  for (let i = 1; i < dayNumbers.length; i++) {
    if (dayNumbers[i] === dayNumbers[i - 1] + 1) {
      running += 1;
      if (running > bestStreakDays) {
        bestStreakDays = running;
      }
    } else if (dayNumbers[i] > dayNumbers[i - 1] + 1) {
      running = 1;
    }
  }

  const todayNumber = dayNumberFromDateKey(todayLocalDate);
  const lastPracticeDay = dayNumbers[dayNumbers.length - 1];
  let currentStreakDays = 0;

  if (todayNumber - lastPracticeDay <= 1 && lastPracticeDay <= todayNumber) {
    currentStreakDays = 1;
    for (let i = dayNumbers.length - 2; i >= 0; i--) {
      if (dayNumbers[i] === dayNumbers[i + 1] - 1) {
        currentStreakDays += 1;
      } else {
        break;
      }
    }
  }

  return { currentStreakDays, bestStreakDays };
}

function aggregateInsightFrequencies(
  lists: Array<string[] | null | undefined>,
  limit = 5,
): ProgressInsightFrequency[] {
  const counts = new Map<string, { text: string; count: number }>();

  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const rawItem of list) {
      if (typeof rawItem !== "string") continue;
      const cleaned = rawItem.trim().replace(/\s+/g, " ");
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { text: cleaned, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, limit);
}

function deduplicateEvaluationsByAttempt(
  evaluations: EvaluationProgressRow[],
): Map<string, EvaluationProgressRow> {
  const byAttempt = new Map<string, EvaluationProgressRow>();
  const seenEvalIds = new Set<string>();

  for (const evaluation of evaluations) {
    if (!evaluation.id || seenEvalIds.has(evaluation.id)) {
      continue;
    }
    seenEvalIds.add(evaluation.id);

    const existing = byAttempt.get(evaluation.attempt_id);
    if (!existing || evaluation.created_at > existing.created_at) {
      byAttempt.set(evaluation.attempt_id, evaluation);
    }
  }

  return byAttempt;
}

function buildNextFocus(params: {
  totalCompletedSessions: number;
  averageOverallScore: number | null;
  lowestSkill: {
    key: ProgressSkillKey;
    label: string;
    averageScore: number;
  } | null;
  currentStreakDays: number;
  distinctPracticeDays: number;
  categoryBreakdown: ProgressCategoryBreakdownItem[];
  difficultyBreakdown: ProgressDifficultyBreakdownItem[];
  preferredCategory?: PracticeCategory | null;
}): ProgressNextFocusItem[] {
  const {
    totalCompletedSessions,
    averageOverallScore,
    lowestSkill,
    currentStreakDays,
    distinctPracticeDays,
    categoryBreakdown,
    difficultyBreakdown,
    preferredCategory,
  } = params;

  if (totalCompletedSessions === 0 || averageOverallScore === null) {
    return [
      {
        title: "Complete your first speaking session",
        description:
          "Record a short response and review your feedback to unlock your score trend, skill breakdown, and personalised coaching focus.",
        recommendedCategory: preferredCategory ?? "hr_interview",
        ctaLabel: "Start first practice",
      },
    ];
  }

  const items: ProgressNextFocusItem[] = [];

  if (lowestSkill) {
    const def = SKILL_DEFINITIONS.find((s) => s.key === lowestSkill.key);
    if (def) {
      items.push({
        title: `Strengthen ${lowestSkill.label} (${lowestSkill.averageScore}/100)`,
        description: `${lowestSkill.label} is currently your lowest average skill across completed evaluations. ${def.coachingTip}`,
        recommendedCategory: def.recommendedCategory,
        ctaLabel: `Practice ${lowestSkill.label}`,
      });
    }
  }

  const practicedCategories = new Set(categoryBreakdown.map((c) => c.category));
  const unexploredCategory = PRACTICE_CATEGORIES.find(
    (cat) => !practicedCategories.has(cat),
  );

  if (currentStreakDays === 0 && distinctPracticeDays > 0) {
    const targetCategory =
      preferredCategory ?? unexploredCategory ?? "everyday_conversation";
    items.push({
      title: "Rebuild your speaking streak",
      description: `You have practiced on ${distinctPracticeDays} ${
        distinctPracticeDays === 1 ? "day" : "days"
      } so far. One short 2-minute session today starts a fresh streak.`,
      recommendedCategory: targetCategory,
      ctaLabel: "Practice today",
    });
  } else if (
    averageOverallScore >= 80 &&
    !difficultyBreakdown.some((d) => d.difficulty === "advanced")
  ) {
    items.push({
      title: "Challenge yourself with Advanced prompts",
      description: `Your average overall score is ${averageOverallScore}/100. Try an Advanced session to stretch structure and vocabulary under harder questions.`,
      recommendedCategory: preferredCategory ?? "technical_interview",
      ctaLabel: "Try Advanced mode",
    });
  } else if (unexploredCategory) {
    items.push({
      title: "Broaden your speaking contexts",
      description:
        "Exploring a new category helps transfer your fluency across interviews, workplace updates, and everyday conversations.",
      recommendedCategory: unexploredCategory,
      ctaLabel: "Explore new category",
    });
  }

  return items.slice(0, 2);
}

/**
 * Pure, deterministic analytics computation over user-scoped Supabase rows.
 * No network calls, no LLM calls, and no fabricated fallback scores.
 */
export function computeProgressAnalytics(input: {
  sessions: SessionProgressRow[];
  attempts: AttemptProgressRow[];
  evaluations: EvaluationProgressRow[];
  tzOffsetMinutes?: number;
  now?: Date;
  preferredCategory?: PracticeCategory | null;
}): ProgressDashboardData {
  const tzOffsetMinutes = input.tzOffsetMinutes ?? 0;
  const now = input.now ?? new Date();
  const todayLocalDate = toLocalDateKey(now, tzOffsetMinutes);

  const evalByAttemptId = deduplicateEvaluationsByAttempt(input.evaluations);

  const attemptsBySessionId = new Map<string, AttemptProgressRow[]>();
  for (const attempt of input.attempts) {
    const list = attemptsBySessionId.get(attempt.session_id) ?? [];
    list.push(attempt);
    attemptsBySessionId.set(attempt.session_id, list);
  }
  for (const list of attemptsBySessionId.values()) {
    list.sort((a, b) => a.attempt_number - b.attempt_number);
  }

  const completedSessions = input.sessions
    .filter((s) => s.status === "completed")
    .slice()
    .sort((a, b) => {
      const aTime = a.completed_at ?? a.started_at;
      const bTime = b.completed_at ?? b.started_at;
      return aTime.localeCompare(bTime);
    });

  let totalDurationSeconds = 0;
  let hasAnyDuration = false;
  let untaggedDifficultySessionCount = 0;

  const completedEvaluations: EvaluationProgressRow[] = [];
  const scoreTrend: ProgressTrendPoint[] = [];
  const practiceDateSet = new Set<string>();

  const categoryTotals = new Map<
    PracticeCategory,
    { sum: number; count: number }
  >();
  const difficultyTotals = new Map<
    QuestionDifficulty,
    { sum: number; count: number }
  >();

  const wpmSamples: number[] = [];
  const fillerSamples: number[] = [];
  const pauseSamples: number[] = [];
  let naturalPaceCount = 0;
  let paceSampleCount = 0;
  let trackedAttemptCount = 0;

  for (const session of completedSessions) {
    const completedTimestamp = session.completed_at ?? session.started_at;
    const localDate = toLocalDateKey(completedTimestamp, tzOffsetMinutes);
    practiceDateSet.add(localDate);

    if (!session.difficulty) {
      untaggedDifficultySessionCount += 1;
    }

    const sessionAttempts = attemptsBySessionId.get(session.id) ?? [];
    let latestSessionEval: EvaluationProgressRow | null = null;

    for (const attempt of sessionAttempts) {
      const insights = sanitizeLiveInsightsSummary(attempt.live_insights);
      if (insights && insights.availability !== "unavailable") {
        trackedAttemptCount += 1;
        if (insights.estimatedWpm !== null) {
          wpmSamples.push(insights.estimatedWpm);
        }
        if (insights.fillerCount !== null) {
          fillerSamples.push(insights.fillerCount);
        }
        if (insights.longPauseCount !== null) {
          pauseSamples.push(insights.longPauseCount);
        }
        if (insights.pace !== null) {
          paceSampleCount += 1;
          if (insights.pace === "Natural") {
            naturalPaceCount += 1;
          }
        }
      }
      if (
        typeof attempt.duration_seconds === "number" &&
        Number.isFinite(attempt.duration_seconds) &&
        attempt.duration_seconds > 0
      ) {
        totalDurationSeconds += Math.round(attempt.duration_seconds);
        hasAnyDuration = true;
      }

      const evaluation = evalByAttemptId.get(attempt.id);
      if (evaluation) {
        completedEvaluations.push(evaluation);
        latestSessionEval = evaluation;
      }
    }

    if (latestSessionEval && isValidScore(latestSessionEval.overall_score)) {
      const score = Math.round(latestSessionEval.overall_score);
      scoreTrend.push({
        sessionId: session.id,
        completedAt: completedTimestamp,
        localDate,
        overallScore: score,
        category: session.category,
        difficulty: session.difficulty ?? null,
        attemptCount: sessionAttempts.length,
      });

      const catEntry = categoryTotals.get(session.category) ?? {
        sum: 0,
        count: 0,
      };
      catEntry.sum += score;
      catEntry.count += 1;
      categoryTotals.set(session.category, catEntry);

      if (session.difficulty) {
        const diffEntry = difficultyTotals.get(session.difficulty) ?? {
          sum: 0,
          count: 0,
        };
        diffEntry.sum += score;
        diffEntry.count += 1;
        difficultyTotals.set(session.difficulty, diffEntry);
      }
    }
  }

  const overallScores = completedEvaluations
    .map((e) => e.overall_score)
    .filter(isValidScore);

  const averageOverallScore =
    overallScores.length > 0
      ? Math.round(
          overallScores.reduce((acc, s) => acc + s, 0) / overallScores.length,
        )
      : null;

  const uniqueSortedDates = Array.from(practiceDateSet).sort();
  const { currentStreakDays, bestStreakDays } = computePracticeStreaks(
    uniqueSortedDates,
    todayLocalDate,
  );

  const skillAverages: ProgressSkillAverage[] = SKILL_DEFINITIONS.map(
    (def) => {
      const scores = completedEvaluations
        .map((e) => e[def.field])
        .filter(isValidScore);
      return {
        key: def.key,
        label: def.label,
        averageScore:
          scores.length > 0
            ? Math.round(scores.reduce((acc, s) => acc + s, 0) / scores.length)
            : null,
        evaluationCount: scores.length,
      };
    },
  );

  let lowestSkill: ProgressDashboardData["lowestSkill"] = null;
  for (const skill of skillAverages) {
    if (skill.averageScore === null) continue;
    if (!lowestSkill || skill.averageScore < lowestSkill.averageScore) {
      lowestSkill = {
        key: skill.key,
        label: skill.label,
        averageScore: skill.averageScore,
      };
    }
  }

  const topStrengths = aggregateInsightFrequencies(
    completedEvaluations.map((e) => e.strengths),
    5,
  );
  const topImprovementAreas = aggregateInsightFrequencies(
    completedEvaluations.map((e) => e.improvement_suggestions),
    5,
  );

  const categoryBreakdown: ProgressCategoryBreakdownItem[] = Array.from(
    categoryTotals.entries(),
  )
    .map(([category, stats]) => ({
      category,
      sessionCount: stats.count,
      averageOverallScore: Math.round(stats.sum / stats.count),
    }))
    .sort((a, b) => b.sessionCount - a.sessionCount);

  const difficultyBreakdown: ProgressDifficultyBreakdownItem[] =
    DIFFICULTY_ORDER.filter((diff) => difficultyTotals.has(diff)).map(
      (diff) => {
        const stats = difficultyTotals.get(diff)!;
        return {
          difficulty: diff,
          sessionCount: stats.count,
          averageOverallScore: Math.round(stats.sum / stats.count),
        };
      },
    );

  const recentActivity: ProgressRecentActivityItem[] = input.sessions
    .slice()
    .sort((a, b) => {
      const aTime = a.completed_at ?? a.started_at;
      const bTime = b.completed_at ?? b.started_at;
      return bTime.localeCompare(aTime);
    })
    .slice(0, 8)
    .map((session) => {
      const sessionAttempts = attemptsBySessionId.get(session.id) ?? [];
      let latestScore: number | null = null;
      for (const attempt of sessionAttempts) {
        const evaluation = evalByAttemptId.get(attempt.id);
        if (evaluation && isValidScore(evaluation.overall_score)) {
          latestScore = Math.round(evaluation.overall_score);
        }
      }
      return {
        sessionId: session.id,
        category: session.category,
        difficulty: session.difficulty ?? null,
        status: session.status,
        startedAt: session.started_at,
        completedAt: session.completed_at,
        attemptCount: sessionAttempts.length,
        overallScore: latestScore,
      };
    });

  const nextFocus = buildNextFocus({
    totalCompletedSessions: completedSessions.length,
    averageOverallScore,
    lowestSkill,
    currentStreakDays,
    distinctPracticeDays: uniqueSortedDates.length,
    categoryBreakdown,
    difficultyBreakdown,
    preferredCategory: input.preferredCategory,
  });

  const deliveryMetrics: ProgressDeliveryMetrics | null =
    trackedAttemptCount > 0
      ? {
          trackedAttemptCount,
          averageWpm:
            wpmSamples.length > 0
              ? Math.round(
                  wpmSamples.reduce((acc, v) => acc + v, 0) / wpmSamples.length,
                )
              : null,
          averageFillerCount:
            fillerSamples.length > 0
              ? Math.round(
                  (fillerSamples.reduce((acc, v) => acc + v, 0) /
                    fillerSamples.length) *
                    10,
                ) / 10
              : null,
          averageLongPauseCount:
            pauseSamples.length > 0
              ? Math.round(
                  (pauseSamples.reduce((acc, v) => acc + v, 0) /
                    pauseSamples.length) *
                    10,
                ) / 10
              : null,
          naturalPaceSharePct:
            paceSampleCount > 0
              ? Math.round((naturalPaceCount / paceSampleCount) * 100)
              : null,
        }
      : null;

  return {
    summary: {
      totalCompletedSessions: completedSessions.length,
      totalPracticeSeconds: hasAnyDuration ? totalDurationSeconds : null,
      averageOverallScore,
      distinctPracticeDays: uniqueSortedDates.length,
      currentStreakDays,
      bestStreakDays,
    },
    scoreTrend,
    skillAverages,
    topStrengths,
    topImprovementAreas,
    lowestSkill,
    categoryBreakdown,
    difficultyBreakdown,
    recentActivity,
    nextFocus,
    untaggedDifficultySessionCount,
    deliveryMetrics,
  };
}

/**
 * Fetches user-scoped sessions, attempts, and evaluations in 3 parallel
 * RLS-enforced queries (no N+1, no raw transcripts/audio) and aggregates
 * the user's progress dashboard.
 */
export async function getUserProgressDashboard(
  supabase: SupabaseClient<Database>,
  userId: string,
  options?: { tzOffsetMinutes?: number },
): Promise<ProgressDashboardData> {
  const [sessionsRes, attemptsRes, evaluationsRes, profileRes] =
    await Promise.all([
      supabase
        .from("practice_sessions")
        .select("id, category, difficulty, status, started_at, completed_at")
        .eq("user_id", userId)
        .order("started_at", { ascending: false })
        .limit(500),
      supabase
        .from("practice_attempts")
        .select(
          "id, session_id, attempt_number, duration_seconds, live_insights, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1500),
      supabase
        .from("speaking_evaluations")
        .select(
          "id, attempt_id, overall_score, confidence_score, clarity_score, grammar_score, fluency_score, vocabulary_score, strengths, improvement_suggestions, created_at",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1500),
      supabase
        .from("user_profiles")
        .select("preferred_category")
        .eq("id", userId)
        .maybeSingle(),
    ]);

  if (sessionsRes.error) {
    throw new AppError(
      ERROR_CODES.DATABASE_UNAVAILABLE,
      `Failed to load practice sessions: ${sessionsRes.error.message}`,
      500,
    );
  }
  if (attemptsRes.error) {
    throw new AppError(
      ERROR_CODES.DATABASE_UNAVAILABLE,
      `Failed to load practice attempts: ${attemptsRes.error.message}`,
      500,
    );
  }
  if (evaluationsRes.error) {
    throw new AppError(
      ERROR_CODES.DATABASE_UNAVAILABLE,
      `Failed to load speaking evaluations: ${evaluationsRes.error.message}`,
      500,
    );
  }

  const profileRow = profileRes.data as {
    preferred_category?: PracticeCategory | null;
  } | null;

  return computeProgressAnalytics({
    sessions: (sessionsRes.data ?? []) as SessionProgressRow[],
    attempts: (attemptsRes.data ?? []) as AttemptProgressRow[],
    evaluations: (evaluationsRes.data ?? []) as EvaluationProgressRow[],
    tzOffsetMinutes: options?.tzOffsetMinutes ?? 0,
    preferredCategory: profileRow?.preferred_category ?? null,
  });
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeLiveInsightsSummary } from "@/lib/services/live-insights.service";
import { toLocalDateKey } from "@/lib/services/progress.service";
import { AppError, ERROR_CODES } from "@/lib/utils/errors";
import type {
  AdaptiveRecommendation,
  DailyPracticePlan,
  LearningProfileConfidence,
  LearningTargetSkill,
  PersonalLearningPathData,
  PersonalSkillSummary,
  PersonalSpeakingProfile,
  PracticeQuestionItem,
  ProgressSkillKey,
} from "@/types/api";
import type {
  Database,
  PracticeAttemptRow,
  PracticeCategory,
  PracticeQuestionRow,
  PracticeSessionRow,
  PreferredLanguage,
  QuestionDifficulty,
  SpeakingEvaluationRow,
} from "@/types/database";

type SessionRow = Pick<
  PracticeSessionRow,
  "id" | "category" | "difficulty" | "status" | "started_at" | "completed_at"
>;

type AttemptRow = Pick<
  PracticeAttemptRow,
  "id" | "session_id" | "question_id" | "attempt_number" | "duration_seconds" | "created_at"
> & {
  live_insights?: Record<string, unknown> | null;
};

type EvaluationRow = Pick<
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

export interface UserLearningPreferences {
  preferredLanguage: PreferredLanguage;
  preferredDifficulty: QuestionDifficulty;
  preferredCategory: PracticeCategory | null;
}

const SKILL_META: Array<{
  key: ProgressSkillKey;
  label: string;
  field: keyof Pick<
    EvaluationRow,
    | "confidence_score"
    | "clarity_score"
    | "grammar_score"
    | "fluency_score"
    | "vocabulary_score"
  >;
}> = [
  { key: "confidence", label: "Confidence", field: "confidence_score" },
  { key: "clarity", label: "Clarity", field: "clarity_score" },
  { key: "grammar", label: "Grammar", field: "grammar_score" },
  { key: "fluency", label: "Fluency", field: "fluency_score" },
  { key: "vocabulary", label: "Vocabulary", field: "vocabulary_score" },
];

function isValidScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function topFrequentStrings(
  lists: Array<string[] | null | undefined>,
  minCount: number,
  limit = 4,
): string[] {
  const counts = new Map<string, { text: string; count: number }>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (typeof raw !== "string") continue;
      const cleaned = raw.trim().replace(/\s+/g, " ");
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
    .filter((entry) => entry.count >= minCount)
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, limit)
    .map((entry) => entry.text);
}

function deduplicateEvaluations(
  evaluations: EvaluationRow[],
): Map<string, EvaluationRow> {
  const map = new Map<string, EvaluationRow>();
  const seenIds = new Set<string>();
  for (const ev of evaluations) {
    if (!ev.id || seenIds.has(ev.id)) continue;
    seenIds.add(ev.id);
    const existing = map.get(ev.attempt_id);
    if (!existing || ev.created_at > existing.created_at) {
      map.set(ev.attempt_id, ev);
    }
  }
  return map;
}

export function buildPersonalSpeakingProfile(input: {
  sessions: SessionRow[];
  attempts: AttemptRow[];
  evaluations: EvaluationRow[];
  now?: Date;
}): {
  profile: PersonalSpeakingProfile;
  completedAttemptMeta: Array<{
    attemptId: string;
    questionId: string | null;
    category: PracticeCategory;
    difficulty: QuestionDifficulty | null;
    overallScore: number;
    createdAt: string;
  }>;
} {
  const now = input.now ?? new Date();
  const evalByAttempt = deduplicateEvaluations(input.evaluations);

  const completedSessions = input.sessions.filter(
    (s) => s.status === "completed",
  );
  const completedSessionById = new Map<string, SessionRow>();
  const practiceDays = new Set<string>();
  for (const session of completedSessions) {
    completedSessionById.set(session.id, session);
    practiceDays.add(toLocalDateKey(session.completed_at ?? session.started_at));
  }

  const completedAttempts = input.attempts
    .filter((a) => completedSessionById.has(a.session_id))
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  const evaluatedPairs: Array<{
    attempt: AttemptRow;
    session: SessionRow;
    evaluation: EvaluationRow;
  }> = [];

  const wpmSamples: number[] = [];
  const paceValues: Array<"Slow" | "Natural" | "Fast"> = [];
  const fillerSamples: number[] = [];
  const pauseSamples: number[] = [];
  const fillerWordCounts = new Map<string, number>();
  let liveInsightsAttemptCount = 0;

  for (const attempt of completedAttempts) {
    const session = completedSessionById.get(attempt.session_id)!;
    const evaluation = evalByAttempt.get(attempt.id);
    if (evaluation && isValidScore(evaluation.overall_score)) {
      evaluatedPairs.push({ attempt, session, evaluation });
    }

    const insights = sanitizeLiveInsightsSummary(attempt.live_insights);
    if (insights && insights.availability !== "unavailable") {
      liveInsightsAttemptCount += 1;
      if (insights.estimatedWpm !== null) {
        wpmSamples.push(insights.estimatedWpm);
      }
      if (insights.pace !== null) {
        paceValues.push(insights.pace);
      }
      if (insights.fillerCount !== null) {
        fillerSamples.push(insights.fillerCount);
      }
      if (insights.longPauseCount !== null) {
        pauseSamples.push(insights.longPauseCount);
      }
      for (const item of insights.fillerBreakdown) {
        fillerWordCounts.set(
          item.word,
          (fillerWordCounts.get(item.word) ?? 0) + item.count,
        );
      }
    }
  }

  const evidenceCount = evaluatedPairs.length;
  const confidenceLevel: LearningProfileConfidence =
    evidenceCount >= 4
      ? "established"
      : evidenceCount >= 2
        ? "emerging"
        : "insufficient";

  const skillTrends: PersonalSkillSummary[] = SKILL_META.map((meta) => {
    const scores = evaluatedPairs
      .map((p) => p.evaluation[meta.field])
      .filter(isValidScore);
    const averageScore =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null;

    let recentDelta: number | null = null;
    if (scores.length >= 4) {
      const splitIndex = Math.floor(scores.length / 2);
      const earlier = scores.slice(0, splitIndex);
      const recent = scores.slice(splitIndex);
      const earlierAvg =
        earlier.reduce((a, b) => a + b, 0) / earlier.length;
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      recentDelta = Math.round(recentAvg - earlierAvg);
    }

    return {
      key: meta.key,
      label: meta.label,
      averageScore,
      recentDelta,
    };
  });

  let strongestSkill: PersonalSpeakingProfile["strongestSkill"] = null;
  let primaryFocusSkill: PersonalSpeakingProfile["primaryFocusSkill"] = null;

  if (evidenceCount >= 2) {
    for (const skill of skillTrends) {
      if (skill.averageScore === null) continue;
      if (!strongestSkill || skill.averageScore > strongestSkill.averageScore) {
        strongestSkill = {
          key: skill.key,
          label: skill.label,
          averageScore: skill.averageScore,
        };
      }
      if (
        !primaryFocusSkill ||
        skill.averageScore < primaryFocusSkill.averageScore
      ) {
        primaryFocusSkill = {
          key: skill.key,
          label: skill.label,
          averageScore: skill.averageScore,
        };
      }
    }
  }

  // Require >= 2 occurrences for established profile; allow top 2 when emerging
  const minInsightRepeat = confidenceLevel === "established" ? 2 : 1;
  const strengths = topFrequentStrings(
    evaluatedPairs.map((p) => p.evaluation.strengths),
    minInsightRepeat,
    4,
  );
  const improvementAreas = topFrequentStrings(
    evaluatedPairs.map((p) => p.evaluation.improvement_suggestions),
    minInsightRepeat,
    4,
  );

  // Delivery patterns require >= 2 tracked live-insight attempts so 1 attempt never becomes a label
  const averageWpm =
    wpmSamples.length >= 2
      ? Math.round(wpmSamples.reduce((a, b) => a + b, 0) / wpmSamples.length)
      : null;
  const naturalSharePct =
    paceValues.length >= 2
      ? Math.round(
          (paceValues.filter((p) => p === "Natural").length /
            paceValues.length) *
            100,
        )
      : null;

  let paceStatus: PersonalSpeakingProfile["pacePattern"]["status"] =
    "insufficient_data";
  if (paceValues.length >= 2) {
    const fastCount = paceValues.filter((p) => p === "Fast").length;
    const slowCount = paceValues.filter((p) => p === "Slow").length;
    if (fastCount / paceValues.length >= 0.5) {
      paceStatus = "often_fast";
    } else if (slowCount / paceValues.length >= 0.5) {
      paceStatus = "often_slow";
    } else {
      paceStatus = "steady";
    }
  }

  const averageFillers =
    fillerSamples.length >= 2
      ? Math.round(
          (fillerSamples.reduce((a, b) => a + b, 0) / fillerSamples.length) *
            10,
        ) / 10
      : null;
  const fillerStatus: PersonalSpeakingProfile["fillerPattern"]["status"] =
    averageFillers === null
      ? "insufficient_data"
      : averageFillers >= 2.5
        ? "elevated"
        : averageFillers >= 1.0
          ? "moderate"
          : "low";
  const topFillers = Array.from(fillerWordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word]) => word);

  const averageLongPauses =
    pauseSamples.length >= 2
      ? Math.round(
          (pauseSamples.reduce((a, b) => a + b, 0) / pauseSamples.length) * 10,
        ) / 10
      : null;
  const pauseStatus: PersonalSpeakingProfile["pausePattern"]["status"] =
    averageLongPauses === null
      ? "insufficient_data"
      : averageLongPauses >= 2.0
        ? "frequent_long_pauses"
        : "balanced";

  let recentImprovementSummary: string | null = null;
  if (evaluatedPairs.length >= 4) {
    const overallScores = evaluatedPairs.map(
      (p) => p.evaluation.overall_score as number,
    );
    const mid = Math.floor(overallScores.length / 2);
    const earlierAvg =
      overallScores.slice(0, mid).reduce((a, b) => a + b, 0) / mid;
    const recentAvg =
      overallScores.slice(mid).reduce((a, b) => a + b, 0) /
      (overallScores.length - mid);
    const delta = Math.round(recentAvg - earlierAvg);
    if (delta >= 4) {
      recentImprovementSummary = `Your recent sessions average ${delta} points higher than your earlier attempts.`;
    } else if (delta <= -4) {
      recentImprovementSummary = `Your recent scores dipped by ${Math.abs(delta)} points — revisiting fundamentals can help steady your flow.`;
    } else {
      recentImprovementSummary =
        "Your overall speaking scores have stayed steady across recent sessions.";
    }
  } else if (evaluatedPairs.length >= 2) {
    const first = evaluatedPairs[0].evaluation.overall_score as number;
    const latest =
      evaluatedPairs[evaluatedPairs.length - 1].evaluation.overall_score as number;
    const delta = latest - first;
    if (delta >= 5) {
      recentImprovementSummary = `Your latest session improved by +${delta} points compared to your first evaluated attempt.`;
    }
  }

  return {
    profile: {
      evidenceCount,
      completedSessionCount: completedSessions.length,
      liveInsightsAttemptCount,
      confidenceLevel,
      strongestSkill,
      primaryFocusSkill,
      strengths,
      improvementAreas,
      pacePattern: {
        status: paceStatus,
        averageWpm,
        naturalSharePct,
      },
      fillerPattern: {
        status: fillerStatus,
        averageFillers,
        topFillers,
      },
      pausePattern: {
        status: pauseStatus,
        averageLongPauses,
      },
      skillTrends,
      recentImprovementSummary,
      consistencyDays: practiceDays.size,
      lastUpdatedAt: now.toISOString(),
    },
    completedAttemptMeta: evaluatedPairs.map((p) => ({
      attemptId: p.attempt.id,
      questionId: p.attempt.question_id,
      category: p.session.category,
      difficulty: p.session.difficulty ?? null,
      overallScore: p.evaluation.overall_score as number,
      createdAt: p.attempt.created_at,
    })),
  };
}

function selectAdaptiveQuestion(params: {
  questions: PracticeQuestionItem[];
  category: PracticeCategory;
  difficulty: QuestionDifficulty;
  language: PreferredLanguage;
  recentQuestionIds: Set<string>;
  excludeQuestionIds?: Set<string>;
}): PracticeQuestionItem | null {
  const {
    questions,
    category,
    difficulty,
    language,
    recentQuestionIds,
    excludeQuestionIds,
  } = params;
  const pool = questions.filter((q) => q.category === category);
  if (pool.length === 0) return null;

  const isAvoided = (id: string) =>
    recentQuestionIds.has(id) || Boolean(excludeQuestionIds?.has(id));

  const exactUnseen = pool.filter(
    (q) =>
      q.difficulty === difficulty &&
      q.language === language &&
      !isAvoided(q.id),
  );
  if (exactUnseen.length > 0) return exactUnseen[0];

  const categoryUnseen = pool.filter((q) => !isAvoided(q.id));
  if (categoryUnseen.length > 0) return categoryUnseen[0];

  const exactNotRepeated = pool.filter(
    (q) =>
      q.difficulty === difficulty &&
      q.language === language &&
      !excludeQuestionIds?.has(q.id),
  );
  if (exactNotRepeated.length > 0) return exactNotRepeated[0];

  const exactMatch = pool.filter(
    (q) => q.difficulty === difficulty && q.language === language,
  );
  if (exactMatch.length > 0) return exactMatch[0];

  return pool[0] ?? null;
}

function nextDifficultyStep(
  current: QuestionDifficulty,
): QuestionDifficulty | null {
  if (current === "beginner") return "intermediate";
  if (current === "intermediate") return "advanced";
  return null;
}

export function generateAdaptiveRecommendations(input: {
  profile: PersonalSpeakingProfile;
  preferences: UserLearningPreferences;
  questions: PracticeQuestionItem[];
  completedAttemptMeta: Array<{
    questionId: string | null;
    category: PracticeCategory;
    difficulty: QuestionDifficulty | null;
    overallScore: number;
  }>;
}): AdaptiveRecommendation[] {
  const { profile, preferences, questions, completedAttemptMeta } = input;
  const recentQuestionIds = new Set(
    completedAttemptMeta
      .slice(-8)
      .map((m) => m.questionId)
      .filter((id): id is string => Boolean(id)),
  );

  const baseDifficulty = preferences.preferredDifficulty;
  const baseLanguage = preferences.preferredLanguage;
  const fallbackCategory = preferences.preferredCategory ?? "hr_interview";

  if (profile.evidenceCount === 0) {
    const q = selectAdaptiveQuestion({
      questions,
      category: fallbackCategory,
      difficulty: baseDifficulty,
      language: baseLanguage,
      recentQuestionIds,
    });
    return [
      {
        id: "rec-starter",
        title: "Establish your speaking baseline",
        explanation:
          "Complete one short response so SpeakWellAI can learn your natural pace, strengths, and areas to focus on.",
        targetSkill: "general",
        whyRecommended:
          "No completed evaluations yet — recommendations adapt automatically once you finish your first session.",
        suggestedDifficulty: baseDifficulty,
        estimatedMinutes: 3,
        recommendedCategory: fallbackCategory,
        preferredLanguage: baseLanguage,
        evidence: ["Based on your saved profile preferences"],
        actionLabel: "Start baseline practice",
        recommendedQuestion: q,
      },
    ];
  }

  const recommendations: AdaptiveRecommendation[] = [];
  const usedSkills = new Set<LearningTargetSkill>();
  const usedQuestionIds = new Set<string>();

  const pushUnique = (
    rec: Omit<AdaptiveRecommendation, "recommendedQuestion">,
  ) => {
    if (usedSkills.has(rec.targetSkill)) return;
    usedSkills.add(rec.targetSkill);
    const chosenQuestion = selectAdaptiveQuestion({
      questions,
      category: rec.recommendedCategory,
      difficulty: rec.suggestedDifficulty,
      language: rec.preferredLanguage,
      recentQuestionIds,
      excludeQuestionIds: usedQuestionIds,
    });
    if (chosenQuestion) {
      usedQuestionIds.add(chosenQuestion.id);
    }
    recommendations.push({
      ...rec,
      recommendedQuestion: chosenQuestion,
    });
  };

  // 1. Elevated filler words (requires >= 2 live-insight attempts)
  if (
    profile.fillerPattern.status === "elevated" &&
    profile.fillerPattern.averageFillers !== null
  ) {
    const cat = preferences.preferredCategory ?? "everyday_conversation";
    pushUnique({
      id: "rec-filler-control",
      title: "Practice pausing instead of using fillers",
      explanation:
        "Work on replacing hesitation sounds with a calm half-second pause between thoughts.",
      targetSkill: "fluency",
      whyRecommended: `You averaged ${profile.fillerPattern.averageFillers} filler words across ${profile.liveInsightsAttemptCount} tracked attempts.`,
      suggestedDifficulty: baseDifficulty,
      estimatedMinutes: 4,
      recommendedCategory: cat,
      preferredLanguage: baseLanguage,
      evidence: [
        `Avg ${profile.fillerPattern.averageFillers} fillers across ${profile.liveInsightsAttemptCount} tracked attempts`,
      ],
      actionLabel: "Practice pause control",
    });
  }

  // 2. Consistently fast speaking pace
  if (
    profile.pacePattern.status === "often_fast" &&
    profile.pacePattern.averageWpm !== null
  ) {
    const cat = preferences.preferredCategory ?? "presentation";
    pushUnique({
      id: "rec-pacing-control",
      title: "Slow down for clearer delivery",
      explanation:
        "Focus on landing key points cleanly with deliberate breaths between sentences.",
      targetSkill: "pacing",
      whyRecommended: `Your speaking speed averaged ${profile.pacePattern.averageWpm} WPM in recent tracked sessions.`,
      suggestedDifficulty: baseDifficulty,
      estimatedMinutes: 4,
      recommendedCategory: cat,
      preferredLanguage: baseLanguage,
      evidence: [
        `Avg ${profile.pacePattern.averageWpm} WPM across ${profile.liveInsightsAttemptCount} tracked attempts`,
      ],
      actionLabel: "Practice steady pacing",
    });
  }

  // 3. Frequent long pauses
  if (
    profile.pausePattern.status === "frequent_long_pauses" &&
    profile.pausePattern.averageLongPauses !== null
  ) {
    const cat = preferences.preferredCategory ?? "everyday_conversation";
    pushUnique({
      id: "rec-smooth-transitions",
      title: "Build smoother sentence transitions",
      explanation:
        "Practice answering familiar prompts using a simple 2-part structure so ideas connect smoothly.",
      targetSkill: "fluency",
      whyRecommended: `You averaged ${profile.pausePattern.averageLongPauses} long pauses (≥ 1s) across recent tracked attempts.`,
      suggestedDifficulty: baseDifficulty,
      estimatedMinutes: 4,
      recommendedCategory: cat,
      preferredLanguage: baseLanguage,
      evidence: [
        `Avg ${profile.pausePattern.averageLongPauses} long pauses per tracked attempt`,
      ],
      actionLabel: "Practice smooth flow",
    });
  }

  // 4. Primary focus skill from Gemini evaluations (>= 2 evaluated attempts)
  if (
    profile.primaryFocusSkill &&
    profile.primaryFocusSkill.averageScore < 85
  ) {
    const skill = profile.primaryFocusSkill;
    const skillMapping: Record<
      ProgressSkillKey,
      {
        title: string;
        explanation: string;
        category: PracticeCategory;
        actionLabel: string;
      }
    > = {
      clarity: {
        title: "Structure your answers with clear points",
        explanation:
          "Lead with your main takeaway first, then support it with one concrete example.",
        category: "technical_interview",
        actionLabel: "Practice answer structure",
      },
      grammar: {
        title: "Strengthen sentence accuracy in context",
        explanation:
          "Use concise, complete sentences when explaining projects or workplace updates.",
        category: "workplace_communication",
        actionLabel: "Practice workplace clarity",
      },
      vocabulary: {
        title: "Expand topic vocabulary naturally",
        explanation:
          "Swap repeated general phrases for specific action verbs and concrete examples.",
        category: "presentation",
        actionLabel: "Practice expressive speaking",
      },
      confidence: {
        title: "Build steady opening confidence",
        explanation:
          "Practice delivering a crisp 2-sentence opening without rushing or second-guessing.",
        category: "hr_interview",
        actionLabel: "Practice confident openings",
      },
      fluency: {
        title: "Practice smooth conversational flow",
        explanation:
          "Speak through everyday prompts at a comfortable rhythm without over-editing mid-sentence.",
        category: "everyday_conversation",
        actionLabel: "Practice speaking flow",
      },
    };

    const chosen = skillMapping[skill.key];
    pushUnique({
      id: `rec-skill-${skill.key}`,
      title: chosen.title,
      explanation: chosen.explanation,
      targetSkill: skill.key,
      whyRecommended: `${skill.label} is currently your lowest average dimension (${skill.averageScore}/100 across ${profile.evidenceCount} evaluated attempts).`,
      suggestedDifficulty: baseDifficulty,
      estimatedMinutes: 5,
      recommendedCategory: preferences.preferredCategory ?? chosen.category,
      preferredLanguage: baseLanguage,
      evidence: [
        `${skill.label} avg: ${skill.averageScore}/100 (${profile.evidenceCount} attempts)`,
      ],
      actionLabel: chosen.actionLabel,
    });
  }

  // 5. Conservative difficulty progression: requires >= 3 attempts at current level & avg >= 82
  const currentLevelAttempts = completedAttemptMeta.filter(
    (m) => m.difficulty === baseDifficulty,
  );
  const nextDiff = nextDifficultyStep(baseDifficulty);
  if (nextDiff && currentLevelAttempts.length >= 3) {
    const avgAtLevel =
      currentLevelAttempts.reduce((acc, m) => acc + m.overallScore, 0) /
      currentLevelAttempts.length;
    if (avgAtLevel >= 82) {
      pushUnique({
        id: `rec-step-up-${nextDiff}`,
        title: `Step up to ${nextDiff} prompts`,
        explanation:
          "You have built consistent scores at your current level. Try slightly more nuanced follow-up questions.",
        targetSkill: "general",
        whyRecommended: `You averaged ${Math.round(avgAtLevel)}/100 across ${currentLevelAttempts.length} ${baseDifficulty} attempts.`,
        suggestedDifficulty: nextDiff,
        estimatedMinutes: 5,
        recommendedCategory: fallbackCategory,
        preferredLanguage: baseLanguage,
        evidence: [
          `${Math.round(avgAtLevel)}/100 avg across ${currentLevelAttempts.length} ${baseDifficulty} attempts`,
        ],
        actionLabel: `Try ${nextDiff} practice`,
      });
    }
  }

  if (recommendations.length === 0) {
    pushUnique({
      id: "rec-consistent-practice",
      title: "Keep building steady momentum",
      explanation:
        "Your recent delivery and structure are balanced. A short session in a fresh context will sharpen adaptability.",
      targetSkill: "general",
      whyRecommended: `Based on ${profile.evidenceCount} evaluated ${profile.evidenceCount === 1 ? "attempt" : "attempts"} so far.`,
      suggestedDifficulty: baseDifficulty,
      estimatedMinutes: 4,
      recommendedCategory: fallbackCategory,
      preferredLanguage: baseLanguage,
      evidence: [`${profile.evidenceCount} completed evaluations`],
      actionLabel: "Start practice session",
    });
  }

  return recommendations.slice(0, 3);
}

export function buildDailyPracticePlan(input: {
  profile: PersonalSpeakingProfile;
  recommendations: AdaptiveRecommendation[];
}): DailyPracticePlan {
  const top = input.recommendations[0];
  return {
    title: top.title,
    exerciseDescription: top.explanation,
    targetSkill:
      top.targetSkill === "general"
        ? "Balanced speaking"
        : top.targetSkill.charAt(0).toUpperCase() + top.targetSkill.slice(1),
    estimatedMinutes: top.estimatedMinutes,
    recommendedCategory: top.recommendedCategory,
    suggestedDifficulty: top.suggestedDifficulty,
    preferredLanguage: top.preferredLanguage,
    recommendedQuestion: top.recommendedQuestion,
    ctaLabel: top.actionLabel,
    adaptedFromEvidenceCount: input.profile.evidenceCount,
  };
}

export function computeLearningPath(input: {
  sessions: SessionRow[];
  attempts: AttemptRow[];
  evaluations: EvaluationRow[];
  preferences: UserLearningPreferences;
  questions: PracticeQuestionItem[];
  now?: Date;
}): PersonalLearningPathData {
  const { profile, completedAttemptMeta } = buildPersonalSpeakingProfile({
    sessions: input.sessions,
    attempts: input.attempts,
    evaluations: input.evaluations,
    now: input.now,
  });

  const recommendations = generateAdaptiveRecommendations({
    profile,
    preferences: input.preferences,
    questions: input.questions,
    completedAttemptMeta,
  });

  const dailyPlan = buildDailyPracticePlan({
    profile,
    recommendations,
  });

  return {
    profile,
    recommendations,
    dailyPlan,
  };
}

/**
 * Derives the user's Personal Speaking Profile, adaptive recommendations,
 * and today's practice plan from existing RLS-scoped Supabase tables.
 */
export async function getUserLearningPath(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<PersonalLearningPathData> {
  const [sessionsRes, attemptsRes, evaluationsRes, profileRes, questionsRes] =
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
          "id, session_id, question_id, attempt_number, duration_seconds, live_insights, created_at",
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
        .from("profiles")
        .select(
          "preferred_language, preferred_difficulty, preferred_category, profession, speaking_goals",
        )
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("practice_questions")
        .select("id, category, difficulty, question_text, language")
        .eq("is_active", true)
        .limit(200),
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

  let profileRow = profileRes.data as {
    preferred_language?: PreferredLanguage;
    preferred_difficulty?: QuestionDifficulty;
    preferred_category?: PracticeCategory | null;
    profession?: string | null;
    speaking_goals?: string[] | null;
  } | null;

  if (profileRes.error) {
    const fallbackProfileRes = await supabase
      .from("profiles")
      .select("preferred_language, preferred_difficulty, preferred_category")
      .eq("id", userId)
      .maybeSingle();
    if (!fallbackProfileRes.error) {
      profileRow = fallbackProfileRes.data as typeof profileRow;
    }
  }

  let inferredCategory: PracticeCategory | null =
    profileRow?.preferred_category ?? null;
  if (!inferredCategory && (profileRow?.profession || profileRow?.speaking_goals?.length)) {
    const joined = `${profileRow?.profession ?? ""} ${(profileRow?.speaking_goals ?? []).join(" ")}`.toLowerCase();
    if (
      joined.includes("technical interview") ||
      joined.includes("software")
    ) {
      inferredCategory = "technical_interview";
    } else if (
      joined.includes("hr interview") ||
      joined.includes("job seeker")
    ) {
      inferredCategory = "hr_interview";
    } else if (joined.includes("viva")) {
      inferredCategory = "college_viva";
    } else if (joined.includes("presentation")) {
      inferredCategory = "presentation";
    } else if (
      joined.includes("workplace") ||
      joined.includes("working professional") ||
      joined.includes("business") ||
      joined.includes("freelancer")
    ) {
      inferredCategory = "workplace_communication";
    } else {
      inferredCategory = "everyday_conversation";
    }
  }

  const preferences: UserLearningPreferences = {
    preferredLanguage: profileRow?.preferred_language ?? "en-IN",
    preferredDifficulty: profileRow?.preferred_difficulty ?? "beginner",
    preferredCategory: inferredCategory,
  };

  const questions: PracticeQuestionItem[] = (
    (questionsRes.data ?? []) as Array<
      Pick<
        PracticeQuestionRow,
        "id" | "category" | "difficulty" | "question_text" | "language"
      >
    >
  ).map((q) => ({
    id: q.id,
    category: q.category,
    difficulty: q.difficulty,
    question_text: q.question_text,
    language: q.language,
  }));

  return computeLearningPath({
    sessions: (sessionsRes.data ?? []) as SessionRow[],
    attempts: (attemptsRes.data ?? []) as AttemptRow[],
    evaluations: (evaluationsRes.data ?? []) as EvaluationRow[],
    preferences,
    questions,
  });
}

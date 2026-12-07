import type {
  AnalysisResult,
  AttemptComparisonData,
  CreateAttemptInput,
  CreateAttemptResult,
  DifficultyLevel,
  EvaluateAttemptInput,
  PracticeCategory,
  PracticeCategoryId,
  PracticeQuestion,
  PracticeService,
  PracticeSessionListItem,
  StartSessionInput,
  StartSessionResult,
  SubmitAttemptInput,
  SubmitRecordingInput,
  TranscriptionPreview,
  UpdateProfileInput,
  UserProfile,
} from "@/types/practice-ui";

export const PRACTICE_CATEGORIES: PracticeCategory[] = [
  {
    id: "technical-interview",
    backendCategory: "technical_interview",
    title: "Technical Interview",
    shortLabel: "Technical",
    description:
      "Explain architecture choices, debugging stories, and core concepts clearly under pressure.",
    questionCount: 2,
  },
  {
    id: "hr-interview",
    backendCategory: "hr_interview",
    title: "HR Interview",
    shortLabel: "HR & Behavioural",
    description:
      "Share your background, strengths, and motivation in a warm, structured way.",
    questionCount: 2,
  },
  {
    id: "college-viva",
    backendCategory: "college_viva",
    title: "College Viva",
    shortLabel: "College Viva",
    description:
      "Walk professors and examiners through your project idea, trade-offs, and results.",
    questionCount: 2,
  },
  {
    id: "presentation",
    backendCategory: "presentation",
    title: "Presentation",
    shortLabel: "Presentation",
    description:
      "Open a demo or seminar cleanly and keep your audience following each point.",
    questionCount: 2,
  },
  {
    id: "workplace-communication",
    backendCategory: "workplace_communication",
    title: "Workplace Communication",
    shortLabel: "Workplace",
    description:
      "Navigate team discussions, explain ideas to colleagues, ask clear questions, and update managers professionally.",
    questionCount: 2,
  },
  {
    id: "everyday-conversation",
    backendCategory: "everyday_conversation",
    title: "Everyday Conversation",
    shortLabel: "Everyday",
    description:
      "Practise everyday standups, team updates, and natural conversations without overthinking.",
    questionCount: 2,
  },
];

export const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    id: "tech-1",
    categoryId: "technical-interview",
    difficulty: "beginner",
    prompt: "Explain a technical concept you've recently learned.",
    guidance:
      "Start with what problem the concept solves, give one concrete example, and keep your pace steady.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "tech-2",
    categoryId: "technical-interview",
    difficulty: "intermediate",
    prompt: "Tell me about a bug that took you a while to solve, and what you learned.",
    guidance:
      "Briefly set the context, share how you narrowed down the cause, and end with the fix.",
    suggestedDurationSeconds: 75,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "hr-1",
    categoryId: "hr-interview",
    difficulty: "beginner",
    prompt: "Tell me about yourself and what makes you interested in this opportunity?",
    guidance:
      "Connect where you are right now (college or recent work), one thing you enjoy building, and why this role fits.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "hr-2",
    categoryId: "hr-interview",
    difficulty: "intermediate",
    prompt: "Describe a time you disagreed with a teammate and how you handled it.",
    guidance:
      "Focus on what you both wanted to achieve, how you listened, and what you agreed on.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "viva-1",
    categoryId: "college-viva",
    difficulty: "beginner",
    prompt: "Explain the main idea behind your recent project.",
    guidance:
      "Imagine explaining it to someone outside your branch: what does it do, who uses it, and how does it work?",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "viva-2",
    categoryId: "college-viva",
    difficulty: "advanced",
    prompt: "If you had two more weeks on this project, what would you improve first?",
    guidance:
      "Pick one realistic improvement and explain why it would matter most for users or reliability.",
    suggestedDurationSeconds: 45,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "pres-1",
    categoryId: "presentation",
    difficulty: "beginner",
    prompt: "Introduce your project or topic in 45 seconds to a new audience.",
    guidance:
      "Open with a clear one-line hook before diving into features or technical details.",
    suggestedDurationSeconds: 45,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "pres-2",
    categoryId: "presentation",
    difficulty: "intermediate",
    prompt: "Summarise the key takeaway from a recent assignment or case study.",
    guidance:
      "Lead with the main conclusion first, then support it with one or two clear reasons.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "work-1",
    categoryId: "workplace-communication",
    difficulty: "advanced",
    prompt: "Explain a technical blocker or trade-off to your manager and propose next steps.",
    guidance:
      "State what is blocked, why it matters for the timeline, and one clear option you recommend.",
    suggestedDurationSeconds: 60,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "work-2",
    categoryId: "workplace-communication",
    difficulty: "beginner",
    prompt: "Ask a clarifying question in a team meeting without sounding unsure.",
    guidance:
      "Briefly acknowledge what you understood, then ask the specific question directly.",
    suggestedDurationSeconds: 45,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "conv-1",
    categoryId: "everyday-conversation",
    difficulty: "beginner",
    prompt: "Give a quick update on what you worked on this week and what's next.",
    guidance:
      "Keep it conversational: one win, one blocker if any, and your next step.",
    suggestedDurationSeconds: 45,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
  {
    id: "conv-2",
    categoryId: "everyday-conversation",
    difficulty: "intermediate",
    prompt: "Explain why you enjoy a hobby or side interest outside academics.",
    guidance:
      "Speak naturally as if chatting with a friend or mentor over chai.",
    suggestedDurationSeconds: 45,
    languagesNote: "Answer in English, Hindi, or Hinglish.",
  },
];

export function getCategories(): PracticeCategory[] {
  return PRACTICE_CATEGORIES;
}

export function getCategoryById(id: string | null | undefined): PracticeCategory {
  return (
    PRACTICE_CATEGORIES.find(
      (cat) => cat.id === id || cat.backendCategory === id,
    ) ?? PRACTICE_CATEGORIES[0]
  );
}

export function getQuestionsByCategory(categoryId: PracticeCategoryId): PracticeQuestion[] {
  return PRACTICE_QUESTIONS.filter((q) => q.categoryId === categoryId);
}

export function getQuestionById(questionId: string | null | undefined): PracticeQuestion {
  return (
    PRACTICE_QUESTIONS.find((q) => q.id === questionId) ?? PRACTICE_QUESTIONS[0]
  );
}

export function getRecommendedQuestion(): PracticeQuestion {
  return PRACTICE_QUESTIONS[2];
}

const DEMO_NOTICE =
  "Illustrative demo feedback — mock mode is active; your audio stayed locally in your browser.";

export function getDemoAnalysis(
  questionId: string,
  attemptNumber: 1 | 2,
): AnalysisResult {
  const question = getQuestionById(questionId);

  if (attemptNumber === 1) {
    if (question.categoryId === "hr-interview") {
      const tokens = [
        { text: "So, ", kind: "normal" as const },
        { text: "actually", kind: "filler" as const },
        { text: " I am in my final year of engineering, and ", kind: "normal" as const },
        { text: "like", kind: "filler" as const },
        { text: " I have been building web apps ", kind: "normal" as const },
        { text: "pause · 2.1s", kind: "pause" as const },
        { text: " and ", kind: "normal" as const },
        { text: "I really, I really", kind: "repetition" as const },
        { text: " enjoy solving user-facing problems, ", kind: "normal" as const },
        { text: "basically", kind: "filler" as const },
        { text: " that's why this role stood out to me.", kind: "normal" as const },
      ];
      return {
        id: `demo-${question.id}-1`,
        questionId: question.id,
        promptText: question.prompt,
        attemptNumber: 1,
        isDemoData: true,
        demoNotice: DEMO_NOTICE,
        transcriptText: tokens.map((t) => t.text).join(""),
        transcriptTokens: tokens,
        fillerCount: 3,
        pauseCount: 1,
        pauseSummary: "1 mid-sentence pause (2.1s)",
        speakingPaceLabel: "154 wpm · slightly rushed",
        clarityFeedback:
          "Your core story—final-year engineering plus building web apps—is clear and genuine. A brief pause before naming what excites you about the role will make your closing land even stronger.",
        suggestions: [
          "Pause for half a beat instead of saying 'actually' or 'basically' when transitioning.",
          "Say 'I really enjoy' once with emphasis—repetition isn't needed for sincerity.",
          "Name one specific project or problem area to anchor your interest in the role.",
        ],
        improvedAnswer:
          "I'm in my final year of engineering, and I've spent the past year building user-facing web applications. What drew me to this role is the chance to solve practical product problems with a team that cares about thoughtful craft.",
      };
    }

    const tokens = [
      { text: "Umm", kind: "filler" as const },
      { text: ", so the main idea is that ", kind: "normal" as const },
      { text: "we wanted, we wanted", kind: "repetition" as const },
      { text: " to make it faster for students to revise ", kind: "normal" as const },
      { text: "pause · 2.3s", kind: "pause" as const },
      { text: " and ", kind: "normal" as const },
      { text: "like", kind: "filler" as const },
      { text: " instead of reading long PDFs, ", kind: "normal" as const },
      { text: "basically", kind: "filler" as const },
      { text: " they can practise aloud in short sessions.", kind: "normal" as const },
    ];
    return {
      id: `demo-${question.id}-1`,
      questionId: question.id,
      promptText: question.prompt,
      attemptNumber: 1,
      isDemoData: true,
      demoNotice: DEMO_NOTICE,
      transcriptText: tokens.map((t) => t.text).join(""),
      transcriptTokens: tokens,
      fillerCount: 3,
      pauseCount: 1,
      pauseSummary: "1 mid-thought pause (2.3s)",
      speakingPaceLabel: "156 wpm · uneven",
      clarityFeedback:
        "The contrast between long PDFs and short speaking sessions is a great insight. Leading with that contrast right at the start helps the listener grasp your idea immediately.",
      suggestions: [
        "Open directly with the problem ('Instead of reading long PDFs...') without 'Umm, so'.",
        "Slow down slightly on the key benefit so the listener has time to absorb it.",
        "Keep your natural conversational warmth—just trim the repeated starter phrase.",
      ],
      improvedAnswer:
        "The main idea is to help students practise speaking aloud in short, focused sessions instead of passively reading long PDFs—so they build real confidence before interviews and vivas.",
    };
  }

  const tokens = [
    {
      text: "The main idea is to help students practise speaking aloud in short sessions instead of reading long PDFs. ",
      kind: "normal" as const,
    },
    { text: "pause · 0.5s", kind: "pause" as const },
    {
      text: " That way, they build clarity and confidence before interviews and vivas.",
      kind: "normal" as const,
    },
  ];
  return {
    id: `demo-${question.id}-2`,
    questionId: question.id,
    promptText: question.prompt,
    attemptNumber: 2,
    isDemoData: true,
    demoNotice: DEMO_NOTICE,
    transcriptText: tokens.map((t) => t.text).join(""),
    transcriptTokens: tokens,
    fillerCount: 0,
    pauseCount: 0,
    pauseSummary: "Natural 0.5s transition",
    speakingPaceLabel: "130 wpm · steady",
    clarityFeedback:
      "You led with the core idea right away and connected it directly to why it matters. The pacing feels calm, deliberate, and easy to follow.",
    suggestions: [
      "This structure (Idea → Why it matters) works well for almost any viva or demo question.",
    ],
    improvedAnswer:
      "The main idea is to help students practise speaking aloud in short sessions instead of reading long PDFs. That way, they build clarity and confidence before interviews and vivas.",
  };
}

export function getDemoComparison(questionId: string): AttemptComparisonData {
  const first = getDemoAnalysis(questionId, 1);
  const second = getDemoAnalysis(questionId, 2);

  return {
    questionId,
    first,
    second,
    improvementSummary:
      "In this illustrative comparison, the second attempt opens directly with the main point, trims filler words and mid-sentence hesitation, and settles into a steadier speaking pace—without changing the speaker's natural tone.",
    isDemoData: true,
  };
}

export const mockPracticeService: PracticeService = {
  mode: "mock",
  getCategories,
  getCategoryById,
  getQuestionsByCategory,
  getQuestionById,
  getRecommendedQuestion,
  async ensureGuestSession(): Promise<void> {
    return;
  },
  async fetchQuestions(
    categoryId?: PracticeCategoryId,
    _languageMode?: unknown,
    difficulty?: DifficultyLevel,
  ): Promise<PracticeQuestion[]> {
    const byCategory = categoryId
      ? getQuestionsByCategory(categoryId)
      : PRACTICE_QUESTIONS;
    if (!difficulty) return byCategory;
    const filtered = byCategory.filter((q) => q.difficulty === difficulty);
    return filtered.length > 0 ? filtered : byCategory;
  },
  async startSession(input: StartSessionInput): Promise<StartSessionResult> {
    const questions = getQuestionsByCategory(input.categoryId);
    const matching = input.difficulty
      ? questions.find((q) => q.difficulty === input.difficulty) ?? questions[0]
      : questions[0];
    return {
      sessionId: `mock-session-${input.categoryId}`,
      difficulty: input.difficulty ?? "beginner",
      suggestedQuestion: matching ?? getRecommendedQuestion(),
    };
  },
  async createAttempt(input: CreateAttemptInput): Promise<CreateAttemptResult> {
    const q = getQuestionById(input.questionId);
    return {
      attemptId: `mock-attempt-${Date.now()}`,
      attemptNumber: 1,
      promptText: input.promptText ?? q.prompt,
      questionId: q.id,
    };
  },
  async transcribeAttempt(input: {
    attemptId: string;
  }): Promise<TranscriptionPreview> {
    return {
      attemptId: input.attemptId,
      transcript: "Mock transcript preview.",
      durationSeconds: 10,
      detectedLanguage: "en-IN",
    };
  },
  async evaluateAttempt(input: EvaluateAttemptInput): Promise<AnalysisResult> {
    return getDemoAnalysis(input.questionId, input.attemptNumber === 2 ? 2 : 1);
  },
  async submitRecordingAndEvaluate(input: SubmitRecordingInput): Promise<AnalysisResult> {
    return getDemoAnalysis(input.questionId, input.attemptNumber === 2 ? 2 : 1);
  },
  async getSessionDetail(
    _sessionId: string,
    fallbackQuestionId?: string,
  ): Promise<AttemptComparisonData> {
    return getDemoComparison(fallbackQuestionId ?? getRecommendedQuestion().id);
  },
  async listSessions(): Promise<PracticeSessionListItem[]> {
    return [
      {
        id: "mock-session-college-viva",
        categoryId: "college-viva",
        categoryTitle: "College Viva",
        difficulty: "beginner",
        status: "completed",
        startedAt: "2026-11-29T09:00:00.000Z",
        completedAt: "2026-11-29T09:04:00.000Z",
        attemptCount: 2,
        overallScore: 82,
        isDemoData: true,
      },
    ];
  },
  async getProfile(): Promise<UserProfile> {
    return {
      id: "mock-guest-id",
      email: null,
      isAnonymous: true,
      displayName: null,
      preferredLanguage: "en-IN",
      preferredDifficulty: "beginner",
      preferredCategory: null,
      englishProficiencyLevel: null,
      speakingGoals: [],
      onboardingCompleted: false,
      profession: null,
      customProfession: null,
      onboardingFollowupQa: [],
      communicationChallenges: [],
      personalizedSummary: null,
      tutorialCompleted: false,
      createdAt: "2026-11-29T00:00:00.000Z",
      updatedAt: "2026-11-29T00:00:00.000Z",
    };
  },
  async updateProfile(input: UpdateProfileInput): Promise<UserProfile> {
    return {
      id: "mock-guest-id",
      email: null,
      isAnonymous: true,
      displayName: input.displayName ?? null,
      preferredLanguage: input.preferredLanguage ?? "en-IN",
      preferredDifficulty: input.preferredDifficulty ?? "beginner",
      preferredCategory: input.preferredCategory ?? null,
      englishProficiencyLevel: input.englishProficiencyLevel ?? null,
      speakingGoals: input.speakingGoals ?? [],
      onboardingCompleted: input.onboardingCompleted ?? false,
      profession: input.profession ?? null,
      customProfession: input.customProfession ?? null,
      onboardingFollowupQa: input.onboardingFollowupQa ?? [],
      communicationChallenges: input.communicationChallenges ?? [],
      personalizedSummary: input.personalizedSummary ?? null,
      tutorialCompleted: input.tutorialCompleted ?? false,
      createdAt: "2026-11-29T00:00:00.000Z",
      updatedAt: new Date().toISOString(),
    };
  },
  async getProgress(): Promise<import("@/types/practice-ui").ProgressDashboardData> {
    return {
      summary: {
        totalCompletedSessions: 0,
        totalPracticeSeconds: null,
        averageOverallScore: null,
        distinctPracticeDays: 0,
        currentStreakDays: 0,
        bestStreakDays: 0,
      },
      scoreTrend: [],
      skillAverages: [
        { key: "confidence", label: "Confidence", averageScore: null, evaluationCount: 0 },
        { key: "clarity", label: "Clarity", averageScore: null, evaluationCount: 0 },
        { key: "grammar", label: "Grammar", averageScore: null, evaluationCount: 0 },
        { key: "fluency", label: "Fluency", averageScore: null, evaluationCount: 0 },
        { key: "vocabulary", label: "Vocabulary", averageScore: null, evaluationCount: 0 },
      ],
      topStrengths: [],
      topImprovementAreas: [],
      lowestSkill: null,
      categoryBreakdown: [],
      difficultyBreakdown: [],
      recentActivity: [],
      nextFocus: [
        {
          title: "Complete your first speaking session",
          description:
            "Record a short response and review your feedback to unlock your score trend, skill breakdown, and personalised coaching focus.",
          recommendedCategory: "hr_interview",
          ctaLabel: "Start first practice",
        },
      ],
      untaggedDifficultySessionCount: 0,
      deliveryMetrics: null,
    };
  },
  async getLearningPath(): Promise<import("@/types/practice-ui").PersonalLearningPathData> {
    return {
      profile: {
        evidenceCount: 0,
        completedSessionCount: 0,
        liveInsightsAttemptCount: 0,
        confidenceLevel: "insufficient",
        strongestSkill: null,
        primaryFocusSkill: null,
        strengths: [],
        improvementAreas: [],
        pacePattern: { status: "insufficient_data", averageWpm: null, naturalSharePct: null },
        fillerPattern: { status: "insufficient_data", averageFillers: null, topFillers: [] },
        pausePattern: { status: "insufficient_data", averageLongPauses: null },
        skillTrends: [],
        recentImprovementSummary: null,
        consistencyDays: 0,
        lastUpdatedAt: new Date().toISOString(),
      },
      recommendations: [
        {
          id: "mock-starter",
          title: "Establish your speaking baseline",
          explanation:
            "Complete one short response so SpeakWellAI can learn your natural pace and areas to focus on.",
          targetSkill: "general",
          whyRecommended: "Demo mode baseline recommendation.",
          suggestedDifficulty: "beginner",
          estimatedMinutes: 3,
          recommendedCategory: "hr_interview",
          preferredLanguage: "en-IN",
          evidence: ["Demo mode"],
          actionLabel: "Start baseline practice",
          recommendedQuestion: null,
        },
      ],
      dailyPlan: {
        title: "Establish your speaking baseline",
        exerciseDescription:
          "Complete one short response so SpeakWellAI can learn your natural pace and areas to focus on.",
        targetSkill: "Balanced speaking",
        estimatedMinutes: 3,
        recommendedCategory: "hr_interview",
        suggestedDifficulty: "beginner",
        preferredLanguage: "en-IN",
        recommendedQuestion: null,
        ctaLabel: "Start baseline practice",
        adaptedFromEvidenceCount: 0,
      },
    };
  },
  async completeSession(): Promise<void> {
    return;
  },
  async getAnalysisResult(input: SubmitAttemptInput): Promise<AnalysisResult> {
    return getDemoAnalysis(input.questionId, input.attemptNumber);
  },
  async getAttemptComparison(questionId: string): Promise<AttemptComparisonData> {
    return getDemoComparison(questionId);
  },
};

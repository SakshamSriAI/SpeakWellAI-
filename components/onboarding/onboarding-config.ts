import {
  PRACTICE_CATEGORIES,
  type EnglishProficiencyLevel,
  type OnboardingFollowupQA,
  type PracticeCategory,
  type PreferredLanguage,
  type QuestionDifficulty,
} from "@/types/database";
import type {
  PracticeCategoryId,
  UpdateProfileInput,
  UserProfile,
} from "@/types/practice-ui";

export const MAX_SPEAKING_GOALS = 10;

export const PROFESSION_OPTIONS = [
  "School Student",
  "College Student",
  "Job Seeker",
  "Software Developer",
  "Working Professional",
  "Business Owner / Entrepreneur",
  "Freelancer",
  "Other",
] as const;

export const SPEAKING_GOAL_OPTIONS = [
  "Prepare for technical interviews",
  "Prepare for HR interviews",
  "Improve my communication skills",
  "Perform better in college vivas",
  "Improve my professional English",
  "Explain my thoughts more clearly",
  "Reduce filler words and unnecessary pauses",
  "Improve my confidence while speaking",
  "Improve my presentation skills",
  "Prepare for workplace conversations",
] as const;

export const TUTORIAL_STEPS = [
  {
    number: "01",
    title: "Dashboard",
    subtitle: "Where to start",
    description:
      "Your daily speaking plan, recommended prompt, and streak live here so you always know what to practise next.",
  },
  {
    number: "02",
    title: "Practice",
    subtitle: "How to begin speaking sessions",
    description:
      "Pick a scenario tailored to your goals—from technical interviews to workplace conversations—and choose your language mode.",
  },
  {
    number: "03",
    title: "Recording",
    subtitle: "How to record and submit responses",
    description:
      "Speak naturally for up to 3 minutes. Watch your live transcript and pacing cues, then submit when you're ready.",
  },
  {
    number: "04",
    title: "AI Feedback",
    subtitle: "How to understand evaluation results",
    description:
      "Receive structured feedback on clarity, fluency, confidence, grammar, and vocabulary—plus a clearer version of your own answer.",
  },
  {
    number: "05",
    title: "Progress",
    subtitle: "How to track improvement",
    description:
      "Follow your score trajectory, skill breakdown, and recurring strengths across sessions over time.",
  },
] as const;

export const LANGUAGE_OPTIONS: ReadonlyArray<{
  value: PreferredLanguage;
  label: string;
  description: string;
}> = [
  {
    value: "en-IN",
    label: "English (India)",
    description: "Clear, natural Indian English phrasing and cadence.",
  },
  {
    value: "hi-IN",
    label: "Hindi",
    description: "Expressive Hindi speaking practice with natural flow.",
  },
  {
    value: "hinglish",
    label: "Hinglish",
    description: "Seamless everyday blend of English and Hindi.",
  },
];

export const PROFICIENCY_OPTIONS: ReadonlyArray<{
  value: EnglishProficiencyLevel;
  label: string;
  description: string;
}> = [
  {
    value: "beginner",
    label: "Beginner",
    description: "Building comfort forming clear, steady sentences.",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Can converse well, working on fluency and structure.",
  },
  {
    value: "upper_intermediate",
    label: "Upper Intermediate",
    description: "Comfortable speaking, refining precision and pace.",
  },
  {
    value: "advanced",
    label: "Advanced",
    description: "Polishing executive presence, nuance, and storytelling.",
  },
];

export const DIFFICULTY_OPTIONS: ReadonlyArray<{
  value: QuestionDifficulty;
  label: string;
  description: string;
}> = [
  {
    value: "beginner",
    label: "Beginner",
    description: "Gentle prompts to warm up and build rhythm.",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    description: "Real-world scenarios with structured follow-ups.",
  },
  {
    value: "advanced",
    label: "Advanced",
    description: "High-stakes questions requiring crisp synthesis.",
  },
];

const CATEGORY_METADATA: Record<
  PracticeCategory,
  { id: PracticeCategoryId; label: string; description: string }
> = {
  technical_interview: {
    id: "technical-interview",
    label: "Technical Interview",
    description: "Explain architecture, projects, and trade-offs clearly.",
  },
  hr_interview: {
    id: "hr-interview",
    label: "HR Interview",
    description: "Share behavioural stories and strengths with poise.",
  },
  college_viva: {
    id: "college-viva",
    label: "College Viva",
    description: "Defend concepts and answer examiner questions calmly.",
  },
  presentation: {
    id: "presentation",
    label: "Presentation",
    description: "Deliver structured talks that keep listeners engaged.",
  },
  workplace_communication: {
    id: "workplace-communication",
    label: "Workplace Communication",
    description: "Lead standups, updates, and stakeholder discussions.",
  },
  everyday_conversation: {
    id: "everyday-conversation",
    label: "Everyday Conversation",
    description: "Speak naturally in social and daily situations.",
  },
};

export const CATEGORY_OPTIONS = PRACTICE_CATEGORIES.map((backendCategory) => ({
  backendCategory,
  ...CATEGORY_METADATA[backendCategory],
}));

export interface OnboardingDraft {
  displayName: string;
  profession: string;
  customProfession: string;
  speakingGoals: string[];
  customGoal: string;
  followupQa: OnboardingFollowupQA[];
  personalizedSummary: string;
  preferredLanguage: PreferredLanguage;
  englishProficiencyLevel: EnglishProficiencyLevel;
  preferredDifficulty: QuestionDifficulty;
  preferredCategory: PracticeCategoryId;
}

export function createInitialDraft(): OnboardingDraft {
  return {
    displayName: "",
    profession: "",
    customProfession: "",
    speakingGoals: [],
    customGoal: "",
    followupQa: [],
    personalizedSummary: "",
    preferredLanguage: "en-IN",
    englishProficiencyLevel: "intermediate",
    preferredDifficulty: "beginner",
    preferredCategory: "everyday-conversation",
  };
}

export function inferCategoryFromGoalsAndRole(
  profession: string,
  goals: string[],
): PracticeCategoryId {
  const joined = `${profession} ${goals.join(" ")}`.toLowerCase();
  if (joined.includes("technical interview") || joined.includes("software")) {
    return "technical-interview";
  }
  if (joined.includes("hr interview") || joined.includes("job seeker")) {
    return "hr-interview";
  }
  if (joined.includes("viva") || joined.includes("college")) {
    return "college-viva";
  }
  if (joined.includes("presentation")) {
    return "presentation";
  }
  if (
    joined.includes("workplace") ||
    joined.includes("working professional") ||
    joined.includes("business") ||
    joined.includes("freelancer")
  ) {
    return "workplace-communication";
  }
  return "everyday-conversation";
}

export function buildPersonalizedSummary(draft: OnboardingDraft): string {
  const roleLabel =
    draft.profession === "Other" && draft.customProfession.trim()
      ? draft.customProfession.trim()
      : draft.profession || "speaker";
  const topGoals = draft.speakingGoals.slice(0, 2);
  const goalPhrase =
    topGoals.length === 0
      ? "speak with greater clarity and confidence"
      : topGoals.length === 1
        ? topGoals[0].toLowerCase()
        : `${topGoals[0].toLowerCase()} and ${topGoals[1].toLowerCase()}`;

  const challenges = draft.followupQa
    .map((item) => item.answer.trim())
    .filter(Boolean);

  if (challenges.length > 0) {
    return `You're a ${roleLabel.toLowerCase()} focusing on ${goalPhrase}. We'll tailor sessions around ${challenges[0].toLowerCase()}.`;
  }

  return `You're a ${roleLabel.toLowerCase()} working to ${goalPhrase}. Your practice plan is tailored around the situations that matter most to you.`;
}

export function buildOnboardingDraftFromProfile(
  profile: UserProfile,
): OnboardingDraft {
  const validGoals = (profile.speakingGoals ?? []).slice(0, MAX_SPEAKING_GOALS);
  const profession = profile.profession ?? "";
  const inferredCategory = inferCategoryFromGoalsAndRole(profession, validGoals);
  return {
    displayName: profile.displayName ?? "",
    profession,
    customProfession: profile.customProfession ?? "",
    speakingGoals: validGoals,
    customGoal: "",
    followupQa: Array.isArray(profile.onboardingFollowupQa)
      ? profile.onboardingFollowupQa
      : [],
    personalizedSummary: profile.personalizedSummary ?? "",
    preferredLanguage: profile.preferredLanguage ?? "en-IN",
    englishProficiencyLevel: profile.englishProficiencyLevel ?? "intermediate",
    preferredDifficulty: profile.preferredDifficulty ?? "beginner",
    preferredCategory: profile.preferredCategory ?? inferredCategory,
  };
}

export function inferResumeStepFromProfile(profile: UserProfile): number {
  if (profile.personalizedSummary) return 5;
  if ((profile.onboardingFollowupQa ?? []).length > 0) return 4;
  if ((profile.speakingGoals ?? []).length > 0) return 3;
  if (profile.profession) return 2;
  return 1;
}

export function toggleSpeakingGoal(
  current: string[],
  goal: string,
  max = MAX_SPEAKING_GOALS,
): string[] {
  const exists = current.some(
    (item) => item.toLowerCase() === goal.toLowerCase(),
  );
  if (exists) {
    return current.filter((item) => item.toLowerCase() !== goal.toLowerCase());
  }
  if (current.length >= max) {
    return current;
  }
  return [...current, goal];
}

export function extractCommunicationChallenges(
  followupQa: OnboardingFollowupQA[],
): string[] {
  return Array.from(
    new Set(
      followupQa
        .map((q) => q.answer.trim())
        .filter((ans) => ans.length > 0 && ans.length <= 80),
    ),
  ).slice(0, MAX_SPEAKING_GOALS);
}

export function buildStepUpdatePayload(
  step: number,
  draft: OnboardingDraft,
): UpdateProfileInput | null {
  const trimmedName = draft.displayName.trim();
  const trimmedCustomRole = draft.customProfession.trim();
  switch (step) {
    case 1:
      return trimmedName ? { displayName: trimmedName } : null;
    case 2:
      return {
        profession: draft.profession || null,
        customProfession:
          draft.profession === "Other" && trimmedCustomRole
            ? trimmedCustomRole
            : null,
      };
    case 3:
      return {
        speakingGoals: draft.speakingGoals.slice(0, MAX_SPEAKING_GOALS),
        preferredCategory: inferCategoryFromGoalsAndRole(
          draft.profession,
          draft.speakingGoals,
        ),
      };
    case 4:
      return {
        onboardingFollowupQa: draft.followupQa,
        communicationChallenges: extractCommunicationChallenges(draft.followupQa),
      };
    case 5:
      return {
        ...(trimmedName ? { displayName: trimmedName } : {}),
        profession: draft.profession || null,
        customProfession:
          draft.profession === "Other" && trimmedCustomRole
            ? trimmedCustomRole
            : null,
        speakingGoals: draft.speakingGoals.slice(0, MAX_SPEAKING_GOALS),
        onboardingFollowupQa: draft.followupQa,
        communicationChallenges: extractCommunicationChallenges(draft.followupQa),
        personalizedSummary:
          draft.personalizedSummary.trim() || buildPersonalizedSummary(draft),
        preferredLanguage: draft.preferredLanguage,
        englishProficiencyLevel: draft.englishProficiencyLevel,
        preferredDifficulty: draft.preferredDifficulty,
        preferredCategory: draft.preferredCategory,
      };
    case 6:
      return {
        ...(trimmedName ? { displayName: trimmedName } : {}),
        profession: draft.profession || null,
        customProfession:
          draft.profession === "Other" && trimmedCustomRole
            ? trimmedCustomRole
            : null,
        speakingGoals: draft.speakingGoals.slice(0, MAX_SPEAKING_GOALS),
        onboardingFollowupQa: draft.followupQa,
        communicationChallenges: extractCommunicationChallenges(draft.followupQa),
        personalizedSummary:
          draft.personalizedSummary.trim() || buildPersonalizedSummary(draft),
        preferredLanguage: draft.preferredLanguage,
        englishProficiencyLevel: draft.englishProficiencyLevel,
        preferredDifficulty: draft.preferredDifficulty,
        preferredCategory: draft.preferredCategory,
        onboardingCompleted: true,
        tutorialCompleted: true,
      };
    default:
      return null;
  }
}

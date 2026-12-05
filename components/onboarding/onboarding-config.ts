import {
  PRACTICE_CATEGORIES,
  type EnglishProficiencyLevel,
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

export const SPEAKING_GOAL_OPTIONS = [
  "Public speaking",
  "Presentations",
  "Interviews",
  "Group discussions",
  "Everyday conversations",
  "Storytelling",
  "Debates",
  "Pitching ideas",
  "Classroom participation",
  "Workplace communication",
  "Pronunciation",
  "Speaking with confidence",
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
  speakingGoals: string[];
  preferredLanguage: PreferredLanguage;
  englishProficiencyLevel: EnglishProficiencyLevel;
  preferredDifficulty: QuestionDifficulty;
  preferredCategory: PracticeCategoryId;
}

export function createInitialDraft(): OnboardingDraft {
  return {
    displayName: "",
    speakingGoals: [],
    preferredLanguage: "en-IN",
    englishProficiencyLevel: "intermediate",
    preferredDifficulty: "beginner",
    preferredCategory: "everyday-conversation",
  };
}

export function buildOnboardingDraftFromProfile(
  profile: UserProfile,
): OnboardingDraft {
  const validGoals = (profile.speakingGoals ?? []).slice(0, MAX_SPEAKING_GOALS);
  return {
    displayName: profile.displayName ?? "",
    speakingGoals: validGoals,
    preferredLanguage: profile.preferredLanguage ?? "en-IN",
    englishProficiencyLevel: profile.englishProficiencyLevel ?? "intermediate",
    preferredDifficulty: profile.preferredDifficulty ?? "beginner",
    preferredCategory: profile.preferredCategory ?? "everyday-conversation",
  };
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

export function buildStepUpdatePayload(
  step: number,
  draft: OnboardingDraft,
): UpdateProfileInput | null {
  const trimmedName = draft.displayName.trim();
  switch (step) {
    case 1:
      return trimmedName ? { displayName: trimmedName } : null;
    case 2:
      return { speakingGoals: draft.speakingGoals.slice(0, MAX_SPEAKING_GOALS) };
    case 3:
      return {
        preferredLanguage: draft.preferredLanguage,
        englishProficiencyLevel: draft.englishProficiencyLevel,
      };
    case 4:
      return {
        preferredDifficulty: draft.preferredDifficulty,
        preferredCategory: draft.preferredCategory,
      };
    case 5:
      return {
        ...(trimmedName ? { displayName: trimmedName } : {}),
        speakingGoals: draft.speakingGoals.slice(0, MAX_SPEAKING_GOALS),
        preferredLanguage: draft.preferredLanguage,
        englishProficiencyLevel: draft.englishProficiencyLevel,
        preferredDifficulty: draft.preferredDifficulty,
        preferredCategory: draft.preferredCategory,
        onboardingCompleted: true,
      };
    default:
      return null;
  }
}

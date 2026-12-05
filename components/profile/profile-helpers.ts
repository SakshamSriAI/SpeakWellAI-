import { MAX_SPEAKING_GOALS } from "@/components/onboarding/onboarding-config";
import type { EnglishProficiencyLevel } from "@/types/database";
import type {
  DifficultyLevel,
  LanguageMode,
  PracticeCategoryId,
  UpdateProfileInput,
  UserProfile,
} from "@/types/practice-ui";

export interface ProfileEditDraft {
  displayName: string;
  speakingGoals: string[];
  preferredLanguage: LanguageMode;
  englishProficiencyLevel: EnglishProficiencyLevel | "";
  preferredDifficulty: DifficultyLevel;
  preferredCategory: PracticeCategoryId | "";
}

export function buildProfileEditDraft(profile: UserProfile): ProfileEditDraft {
  return {
    displayName: profile.displayName ?? "",
    speakingGoals: [...(profile.speakingGoals ?? [])],
    preferredLanguage: profile.preferredLanguage,
    englishProficiencyLevel: profile.englishProficiencyLevel ?? "",
    preferredDifficulty: profile.preferredDifficulty,
    preferredCategory: profile.preferredCategory ?? "",
  };
}

function normalizeGoals(goals: string[]): string[] {
  return goals.map((g) => g.trim()).filter(Boolean);
}

export function hasProfileDraftChanges(
  profile: UserProfile | null,
  draft: ProfileEditDraft,
): boolean {
  if (!profile) return false;
  const savedGoals = profile.speakingGoals ?? [];
  const draftGoals = normalizeGoals(draft.speakingGoals);
  const goalsChanged =
    savedGoals.length !== draftGoals.length ||
    savedGoals.some((goal, idx) => goal !== draftGoals[idx]);

  return (
    draft.displayName.trim() !== (profile.displayName ?? "") ||
    goalsChanged ||
    draft.preferredLanguage !== profile.preferredLanguage ||
    (draft.englishProficiencyLevel || null) !==
      (profile.englishProficiencyLevel ?? null) ||
    draft.preferredDifficulty !== profile.preferredDifficulty ||
    (draft.preferredCategory || null) !== profile.preferredCategory
  );
}

export function validateProfileEditDraft(
  draft: ProfileEditDraft,
): string | null {
  const trimmedName = draft.displayName.trim();
  if (trimmedName.length > 80) {
    return "Display name cannot exceed 80 characters.";
  }

  const goals = normalizeGoals(draft.speakingGoals);
  if (goals.length > MAX_SPEAKING_GOALS) {
    return `You can select at most ${MAX_SPEAKING_GOALS} speaking goals.`;
  }

  const seen = new Set<string>();
  for (const goal of goals) {
    if (goal.length > 80) {
      return "Each speaking goal cannot exceed 80 characters.";
    }
    const key = goal.toLowerCase();
    if (seen.has(key)) {
      return "Duplicate speaking goals are not allowed.";
    }
    seen.add(key);
  }

  return null;
}

/**
 * Builds the PATCH /api/profile payload without altering onboardingCompleted.
 */
export function buildProfileUpdatePayload(
  draft: ProfileEditDraft,
): UpdateProfileInput {
  const trimmedName = draft.displayName.trim();
  return {
    displayName: trimmedName.length > 0 ? trimmedName : null,
    speakingGoals: normalizeGoals(draft.speakingGoals).slice(
      0,
      MAX_SPEAKING_GOALS,
    ),
    preferredLanguage: draft.preferredLanguage,
    englishProficiencyLevel: draft.englishProficiencyLevel || null,
    preferredDifficulty: draft.preferredDifficulty,
    preferredCategory: draft.preferredCategory || null,
  };
}

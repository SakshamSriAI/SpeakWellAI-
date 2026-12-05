import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildOnboardingDraftFromProfile,
  buildStepUpdatePayload,
  CATEGORY_OPTIONS,
  createInitialDraft,
  DIFFICULTY_OPTIONS,
  LANGUAGE_OPTIONS,
  MAX_SPEAKING_GOALS,
  PROFICIENCY_OPTIONS,
  SPEAKING_GOAL_OPTIONS,
  toggleSpeakingGoal,
} from "@/components/onboarding/onboarding-config";
import { apiPracticeService, resetSessionClientCache } from "@/lib/practice/api-practice-service";
import { PRACTICE_CATEGORIES, type ProfileRow } from "@/types/database";
import { PracticeApiError, type UserProfile } from "@/types/practice-ui";

describe("Onboarding configuration and state helpers", () => {
  it("prefills onboarding draft from an existing user profile", () => {
    const profile: UserProfile = {
      id: "user-1",
      email: "aarav@example.com",
      isAnonymous: false,
      displayName: "Aarav Sharma",
      preferredLanguage: "hinglish",
      preferredDifficulty: "intermediate",
      preferredCategory: "hr-interview",
      englishProficiencyLevel: "upper_intermediate",
      speakingGoals: ["Interviews", "Storytelling"],
      onboardingCompleted: false,
      createdAt: "2026-12-05T00:00:00Z",
      updatedAt: "2026-12-05T00:00:00Z",
    };

    const draft = buildOnboardingDraftFromProfile(profile);

    expect(draft).toEqual({
      displayName: "Aarav Sharma",
      speakingGoals: ["Interviews", "Storytelling"],
      preferredLanguage: "hinglish",
      englishProficiencyLevel: "upper_intermediate",
      preferredDifficulty: "intermediate",
      preferredCategory: "hr-interview",
    });
  });

  it("supports goal selection, deselection, and enforces maximum 10 speaking goals", () => {
    let selected: string[] = [];

    for (let i = 0; i < 12; i++) {
      selected = toggleSpeakingGoal(selected, SPEAKING_GOAL_OPTIONS[i]);
    }

    expect(selected).toHaveLength(MAX_SPEAKING_GOALS);
    expect(selected).not.toContain(SPEAKING_GOAL_OPTIONS[10]);
    expect(selected).not.toContain(SPEAKING_GOAL_OPTIONS[11]);

    // Deselect one goal and add another
    selected = toggleSpeakingGoal(selected, SPEAKING_GOAL_OPTIONS[0]);
    expect(selected).toHaveLength(9);
    expect(selected).not.toContain(SPEAKING_GOAL_OPTIONS[0]);

    selected = toggleSpeakingGoal(selected, SPEAKING_GOAL_OPTIONS[10]);
    expect(selected).toHaveLength(10);
    expect(selected).toContain(SPEAKING_GOAL_OPTIONS[10]);
  });

  it("exposes exact backend enum values for language, proficiency, difficulty, and categories", () => {
    expect(LANGUAGE_OPTIONS.map((o) => o.value)).toEqual([
      "en-IN",
      "hi-IN",
      "hinglish",
    ]);
    expect(PROFICIENCY_OPTIONS.map((o) => o.value)).toEqual([
      "beginner",
      "intermediate",
      "upper_intermediate",
      "advanced",
    ]);
    expect(DIFFICULTY_OPTIONS.map((o) => o.value)).toEqual([
      "beginner",
      "intermediate",
      "advanced",
    ]);
    expect(CATEGORY_OPTIONS.map((o) => o.backendCategory)).toEqual([
      ...PRACTICE_CATEGORIES,
    ]);
  });

  it("builds step payloads without setting onboardingCompleted until step 5", () => {
    const draft = {
      ...createInitialDraft(),
      displayName: "Meera",
      speakingGoals: ["Presentations", "Public speaking"],
      preferredLanguage: "hi-IN" as const,
      englishProficiencyLevel: "advanced" as const,
      preferredDifficulty: "advanced" as const,
      preferredCategory: "presentation" as const,
    };

    expect(buildStepUpdatePayload(1, draft)).toEqual({ displayName: "Meera" });
    expect(buildStepUpdatePayload(2, draft)).toEqual({
      speakingGoals: ["Presentations", "Public speaking"],
    });
    expect(buildStepUpdatePayload(3, draft)).toEqual({
      preferredLanguage: "hi-IN",
      englishProficiencyLevel: "advanced",
    });
    expect(buildStepUpdatePayload(4, draft)).toEqual({
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
    });
    expect(buildStepUpdatePayload(5, draft)).toEqual({
      displayName: "Meera",
      speakingGoals: ["Presentations", "Public speaking"],
      preferredLanguage: "hi-IN",
      englishProficiencyLevel: "advanced",
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
      onboardingCompleted: true,
    });
  });
});

describe("Onboarding profile API persistence via apiPracticeService", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetSessionClientCache();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads and persists onboarding fields including speakingGoals and onboardingCompleted", async () => {
    const mockRow: Partial<ProfileRow> = {};
    void mockRow;

    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/session") {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              created: false,
              authenticated: true,
              status: "authenticated",
              isGuest: false,
              canUpgrade: false,
              user: { id: "user-1", isAnonymous: false, email: "meera@example.com", authProvider: "email", createdAt: "2026-12-05T00:00:00Z" },
            },
            error: null,
          }),
          { status: 200 },
        );
      }

      if (url === "/api/profile" && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: "user-1",
              email: "meera@example.com",
              isAnonymous: false,
              displayName: "Meera",
              preferredLanguage: "en-IN",
              preferredDifficulty: "beginner",
              preferredCategory: null,
              englishProficiencyLevel: "intermediate",
              speakingGoals: ["Presentations"],
              onboardingCompleted: false,
              createdAt: "2026-12-05T00:00:00Z",
              updatedAt: "2026-12-05T00:00:00Z",
            },
            error: null,
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          data: {
            id: "user-1",
            email: "meera@example.com",
            isAnonymous: false,
            displayName: "Meera",
            preferredLanguage: "hinglish",
            preferredDifficulty: "intermediate",
            preferredCategory: "presentation",
            englishProficiencyLevel: "upper_intermediate",
            speakingGoals: ["Presentations", "Storytelling"],
            onboardingCompleted: true,
            createdAt: "2026-12-05T00:00:00Z",
            updatedAt: "2026-12-05T00:05:00Z",
          },
          error: null,
        }),
        { status: 200 },
      );
    });

    const loaded = await apiPracticeService.getProfile();
    expect(loaded.speakingGoals).toEqual(["Presentations"]);
    expect(loaded.onboardingCompleted).toBe(false);
    expect(loaded.englishProficiencyLevel).toBe("intermediate");

    const updated = await apiPracticeService.updateProfile({
      displayName: "Meera",
      preferredLanguage: "hinglish",
      preferredDifficulty: "intermediate",
      preferredCategory: "presentation",
      englishProficiencyLevel: "upper_intermediate",
      speakingGoals: ["Presentations", "Storytelling"],
      onboardingCompleted: true,
    });

    expect(updated.onboardingCompleted).toBe(true);
    expect(updated.speakingGoals).toEqual(["Presentations", "Storytelling"]);
    expect(updated.preferredCategory).toBe("presentation");

    const patchCall = fetchMock.mock.calls.find(
      (call) => call[0] === "/api/profile" && call[1]?.method === "PATCH",
    );
    expect(patchCall).toBeDefined();
    expect(JSON.parse(patchCall![1]!.body as string)).toEqual({
      display_name: "Meera",
      preferred_language: "hinglish",
      preferred_difficulty: "intermediate",
      preferred_category: "presentation",
      english_proficiency_level: "upper_intermediate",
      speaking_goals: ["Presentations", "Storytelling"],
      onboarding_completed: true,
    });
  });

  it("throws PracticeApiError on API failure so onboarding is not marked complete prematurely", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/session") {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              created: false,
              authenticated: true,
              status: "authenticated",
              isGuest: false,
              canUpgrade: false,
              user: { id: "user-1", isAnonymous: false, email: "meera@example.com", authProvider: "email", createdAt: "2026-12-05T00:00:00Z" },
            },
            error: null,
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          success: false,
          data: null,
          error: {
            code: "VALIDATION_ERROR",
            message: "You can select at most 10 speaking goals.",
          },
        }),
        { status: 400 },
      );
    });

    await expect(
      apiPracticeService.updateProfile({
        speakingGoals: Array.from({ length: 11 }, (_, i) => `Goal ${i + 1}`),
        onboardingCompleted: true,
      }),
    ).rejects.toBeInstanceOf(PracticeApiError);
  });
});

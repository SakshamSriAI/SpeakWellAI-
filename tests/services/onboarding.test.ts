import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildOnboardingDraftFromProfile,
  buildPersonalizedSummary,
  buildStepUpdatePayload,
  CATEGORY_OPTIONS,
  createInitialDraft,
  DIFFICULTY_OPTIONS,
  inferResumeStepFromProfile,
  LANGUAGE_OPTIONS,
  MAX_SPEAKING_GOALS,
  PROFESSION_OPTIONS,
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
      profession: "College Student",
      customProfession: null,
      preferredLanguage: "hinglish",
      preferredDifficulty: "intermediate",
      preferredCategory: "hr-interview",
      englishProficiencyLevel: "upper_intermediate",
      speakingGoals: ["Prepare for HR interviews", "Explain my thoughts more clearly"],
      onboardingFollowupQa: [
        {
          id: "q1",
          question: "What feels hardest?",
          inputType: "chips",
          answer: "Structuring answers",
        },
      ],
      communicationChallenges: ["Structuring answers"],
      personalizedSummary: "Focusing on HR interviews.",
      onboardingCompleted: false,
      tutorialCompleted: false,
      createdAt: "2026-12-05T00:00:00Z",
      updatedAt: "2026-12-05T00:00:00Z",
    };

    const draft = buildOnboardingDraftFromProfile(profile);

    expect(draft).toEqual({
      displayName: "Aarav Sharma",
      profession: "College Student",
      customProfession: "",
      speakingGoals: ["Prepare for HR interviews", "Explain my thoughts more clearly"],
      customGoal: "",
      followupQa: [
        {
          id: "q1",
          question: "What feels hardest?",
          inputType: "chips",
          answer: "Structuring answers",
        },
      ],
      personalizedSummary: "Focusing on HR interviews.",
      preferredLanguage: "hinglish",
      englishProficiencyLevel: "upper_intermediate",
      preferredDifficulty: "intermediate",
      preferredCategory: "hr-interview",
    });
  });

  it("supports goal selection, deselection, and enforces maximum 10 speaking goals", () => {
    let selected: string[] = [];

    for (let i = 0; i < SPEAKING_GOAL_OPTIONS.length; i++) {
      selected = toggleSpeakingGoal(selected, SPEAKING_GOAL_OPTIONS[i]);
    }
    selected = toggleSpeakingGoal(selected, "Extra Goal 1");
    selected = toggleSpeakingGoal(selected, "Extra Goal 2");

    expect(selected).toHaveLength(MAX_SPEAKING_GOALS);
    expect(selected).not.toContain("Extra Goal 1");
    expect(selected).not.toContain("Extra Goal 2");

    // Deselect one goal and add another
    selected = toggleSpeakingGoal(selected, SPEAKING_GOAL_OPTIONS[0]);
    expect(selected).toHaveLength(9);
    expect(selected).not.toContain(SPEAKING_GOAL_OPTIONS[0]);

    selected = toggleSpeakingGoal(selected, "Extra Goal 1");
    expect(selected).toHaveLength(10);
    expect(selected).toContain("Extra Goal 1");
  });

  it("exposes profession options, personalized summary, and resume step inference", () => {
    expect(PROFESSION_OPTIONS).toContain("College Student");
    expect(PROFESSION_OPTIONS).toContain("Software Developer");
    expect(PROFESSION_OPTIONS).toContain("Other");

    const draft = {
      ...createInitialDraft(),
      profession: "Other",
      customProfession: "Product Designer",
      speakingGoals: ["Improve my presentation skills"],
      followupQa: [
        {
          id: "q1",
          question: "What feels hardest?",
          inputType: "chips" as const,
          answer: "Pacing during design reviews",
        },
      ],
    };

    const summary = buildPersonalizedSummary(draft);
    expect(summary).toContain("product designer");
    expect(summary).toContain("improve my presentation skills");
    expect(summary).toContain("pacing during design reviews");

    expect(
      inferResumeStepFromProfile({
        id: "u1",
        email: null,
        displayName: null,
        isAnonymous: false,
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: null,
        englishProficiencyLevel: "intermediate",
        speakingGoals: [],
        onboardingCompleted: false,
        createdAt: "",
        updatedAt: "",
      }),
    ).toBe(1);
    expect(
      inferResumeStepFromProfile({
        id: "u1",
        email: null,
        displayName: null,
        isAnonymous: false,
        profession: "Job Seeker",
        preferredLanguage: "en-IN",
        preferredDifficulty: "beginner",
        preferredCategory: null,
        englishProficiencyLevel: "intermediate",
        speakingGoals: ["Prepare for HR interviews"],
        onboardingCompleted: false,
        createdAt: "",
        updatedAt: "",
      }),
    ).toBe(3);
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

  it("builds step payloads without setting onboardingCompleted until step 6", () => {
    const draft = {
      ...createInitialDraft(),
      displayName: "Meera",
      profession: "Working Professional",
      speakingGoals: ["Improve my presentation skills"],
      followupQa: [
        {
          id: "q1",
          question: "Which situations matter most?",
          inputType: "chips" as const,
          answer: "Client demos",
        },
      ],
      personalizedSummary: "Practicing crisp client demo storytelling.",
      preferredLanguage: "hi-IN" as const,
      englishProficiencyLevel: "advanced" as const,
      preferredDifficulty: "advanced" as const,
      preferredCategory: "presentation" as const,
    };

    expect(buildStepUpdatePayload(1, draft)).toEqual({ displayName: "Meera" });
    expect(buildStepUpdatePayload(2, draft)).toEqual({
      profession: "Working Professional",
      customProfession: null,
    });
    expect(buildStepUpdatePayload(3, draft)).toEqual({
      speakingGoals: ["Improve my presentation skills"],
      preferredCategory: "presentation",
    });
    expect(buildStepUpdatePayload(4, draft)).toEqual({
      onboardingFollowupQa: [
        {
          id: "q1",
          question: "Which situations matter most?",
          inputType: "chips",
          answer: "Client demos",
        },
      ],
      communicationChallenges: ["Client demos"],
    });
    expect(buildStepUpdatePayload(5, draft)).toEqual({
      displayName: "Meera",
      profession: "Working Professional",
      customProfession: null,
      speakingGoals: ["Improve my presentation skills"],
      onboardingFollowupQa: [
        {
          id: "q1",
          question: "Which situations matter most?",
          inputType: "chips",
          answer: "Client demos",
        },
      ],
      communicationChallenges: ["Client demos"],
      personalizedSummary: "Practicing crisp client demo storytelling.",
      preferredLanguage: "hi-IN",
      englishProficiencyLevel: "advanced",
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
    });
    expect(buildStepUpdatePayload(6, draft)).toEqual({
      displayName: "Meera",
      profession: "Working Professional",
      customProfession: null,
      speakingGoals: ["Improve my presentation skills"],
      onboardingFollowupQa: [
        {
          id: "q1",
          question: "Which situations matter most?",
          inputType: "chips",
          answer: "Client demos",
        },
      ],
      communicationChallenges: ["Client demos"],
      personalizedSummary: "Practicing crisp client demo storytelling.",
      preferredLanguage: "hi-IN",
      englishProficiencyLevel: "advanced",
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
      onboardingCompleted: true,
      tutorialCompleted: true,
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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildProfileEditDraft,
  buildProfileUpdatePayload,
  hasProfileDraftChanges,
  validateProfileEditDraft,
} from "@/components/profile/profile-helpers";
import {
  apiPracticeService,
  resetSessionClientCache,
} from "@/lib/practice/api-practice-service";
import { PracticeApiError, type UserProfile } from "@/types/practice-ui";

const REGISTERED_PROFILE: UserProfile = {
  id: "user-123",
  email: "kavya@example.com",
  isAnonymous: false,
  displayName: "Kavya Iyer",
  preferredLanguage: "hinglish",
  preferredDifficulty: "intermediate",
  preferredCategory: "workplace-communication",
  englishProficiencyLevel: "upper_intermediate",
  speakingGoals: ["Presentations", "Workplace communication"],
  onboardingCompleted: true,
  createdAt: "2026-11-29T00:00:00Z",
  updatedAt: "2026-12-05T00:00:00Z",
};

describe("Phase 3F profile helpers, validation, and onboardingCompleted preservation", () => {
  it("builds edit draft from loaded profile with all onboarding fields", () => {
    const draft = buildProfileEditDraft(REGISTERED_PROFILE);

    expect(draft).toEqual({
      displayName: "Kavya Iyer",
      speakingGoals: ["Presentations", "Workplace communication"],
      preferredLanguage: "hinglish",
      englishProficiencyLevel: "upper_intermediate",
      preferredDifficulty: "intermediate",
      preferredCategory: "workplace-communication",
    });
  });

  it("detects unsaved changes across all editable fields and resets cleanly on cancel", () => {
    const draft = buildProfileEditDraft(REGISTERED_PROFILE);
    expect(hasProfileDraftChanges(REGISTERED_PROFILE, draft)).toBe(false);

    expect(
      hasProfileDraftChanges(REGISTERED_PROFILE, {
        ...draft,
        speakingGoals: ["Presentations"],
      }),
    ).toBe(true);

    expect(
      hasProfileDraftChanges(REGISTERED_PROFILE, {
        ...draft,
        englishProficiencyLevel: "advanced",
      }),
    ).toBe(true);

    expect(
      hasProfileDraftChanges(REGISTERED_PROFILE, {
        ...draft,
        preferredCategory: "",
      }),
    ).toBe(true);
  });

  it("validates displayName length, max 10 speaking goals, and duplicate goals", () => {
    const base = buildProfileEditDraft(REGISTERED_PROFILE);
    expect(validateProfileEditDraft(base)).toBeNull();

    expect(
      validateProfileEditDraft({ ...base, displayName: "a".repeat(81) }),
    ).toBe("Display name cannot exceed 80 characters.");

    expect(
      validateProfileEditDraft({
        ...base,
        speakingGoals: Array.from({ length: 11 }, (_, i) => `Goal ${i + 1}`),
      }),
    ).toBe("You can select at most 10 speaking goals.");

    expect(
      validateProfileEditDraft({
        ...base,
        speakingGoals: ["Storytelling", "storytelling"],
      }),
    ).toBe("Duplicate speaking goals are not allowed.");

    expect(
      validateProfileEditDraft({
        ...base,
        speakingGoals: Array.from({ length: 10 }, (_, i) => `Goal ${i + 1}`),
      }),
    ).toBeNull();
  });

  it("builds update payload with all editable fields and never mutates onboardingCompleted", () => {
    const draft = {
      ...buildProfileEditDraft(REGISTERED_PROFILE),
      displayName: "  Kavya N.  ",
      speakingGoals: ["Public speaking", "Interviews"],
      preferredLanguage: "en-IN" as const,
      englishProficiencyLevel: "advanced" as const,
      preferredDifficulty: "advanced" as const,
      preferredCategory: "presentation" as const,
    };

    const payload = buildProfileUpdatePayload(draft);

    expect(payload).toEqual({
      displayName: "Kavya N.",
      speakingGoals: ["Public speaking", "Interviews"],
      preferredLanguage: "en-IN",
      englishProficiencyLevel: "advanced",
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
    });
    expect("onboardingCompleted" in payload).toBe(false);
  });
});

describe("Phase 3F /api/profile client integration", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    resetSessionClientCache();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("persists all edited profile fields without sending onboarding_completed and handles API errors", async () => {
    let profilePatchCount = 0;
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
              user: {
                id: "user-123",
                isAnonymous: false,
                email: "kavya@example.com",
                authProvider: "email",
                createdAt: "2026-11-29T00:00:00Z",
              },
            },
            error: null,
          }),
          { status: 200 },
        );
      }

      profilePatchCount += 1;
      if (profilePatchCount === 1) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              id: "user-123",
              email: "kavya@example.com",
              isAnonymous: false,
              displayName: "Kavya N.",
              preferredLanguage: "en-IN",
              preferredDifficulty: "advanced",
              preferredCategory: "presentation",
              englishProficiencyLevel: "advanced",
              speakingGoals: ["Public speaking", "Interviews"],
              onboardingCompleted: true,
              createdAt: "2026-11-29T00:00:00Z",
              updatedAt: "2026-12-05T11:00:00Z",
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
            message: "Unable to update profile.",
          },
        }),
        { status: 400 },
      );
    });

    const payload = buildProfileUpdatePayload({
      displayName: "Kavya N.",
      speakingGoals: ["Public speaking", "Interviews"],
      preferredLanguage: "en-IN",
      englishProficiencyLevel: "advanced",
      preferredDifficulty: "advanced",
      preferredCategory: "presentation",
    });

    const updated = await apiPracticeService.updateProfile(payload);
    expect(updated.onboardingCompleted).toBe(true);
    expect(updated.speakingGoals).toEqual(["Public speaking", "Interviews"]);
    expect(updated.englishProficiencyLevel).toBe("advanced");

    const patchCall = fetchMock.mock.calls.find(
      (call) => call[0] === "/api/profile" && call[1]?.method === "PATCH",
    );
    expect(patchCall).toBeDefined();
    const patchBody = JSON.parse(patchCall![1]!.body as string);
    expect(patchBody).not.toHaveProperty("onboarding_completed");

    await expect(
      apiPracticeService.updateProfile(payload),
    ).rejects.toBeInstanceOf(PracticeApiError);
  });
});

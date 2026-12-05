import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockUpdateUser = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetOrCreateProfile = vi.fn();
const mockUpdateOwnProfile = vi.fn();

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
        updateUser: mockUpdateUser,
        signOut: mockSignOut,
      },
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/services/practice.service", () => ({
  getOrCreateProfile: mockGetOrCreateProfile,
  updateOwnProfile: mockUpdateOwnProfile,
}));

describe("/api/profile", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
    mockUpdateUser.mockResolvedValue({ data: { user: null }, error: null });
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: USER_ID,
          email: "aarav@example.com",
          is_anonymous: false,
          user_metadata: { display_name: "Aarav" },
        },
      },
      error: null,
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("rejects unauthenticated GET and PATCH with 401", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { GET, PATCH } = await import("@/app/api/profile/route");
    const getRes = await GET(new NextRequest("http://localhost:3000/api/profile"));
    expect(getRes.status).toBe(401);
    expect((await getRes.json()).error.code).toBe(ERROR_CODES.UNAUTHENTICATED);

    const patchRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: "Hacker" }),
      }),
    );
    expect(patchRes.status).toBe(401);
  });

  it("loads authenticated user profile and preferences via GET /api/profile", async () => {
    mockGetOrCreateProfile.mockResolvedValueOnce({
      id: USER_ID,
      display_name: "Aarav",
      preferred_language: "hinglish",
      preferred_difficulty: "intermediate",
      preferred_category: "workplace_communication",
      english_proficiency_level: "upper_intermediate",
      speaking_goals: ["HR Interviews", "Clear explanations"],
      onboarding_completed: true,
      created_at: "2026-11-29T00:00:00Z",
      updated_at: "2026-11-29T01:00:00Z",
    });

    const { GET } = await import("@/app/api/profile/route");
    const res = await GET(new NextRequest("http://localhost:3000/api/profile"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      id: USER_ID,
      email: "aarav@example.com",
      isAnonymous: false,
      displayName: "Aarav",
      preferredLanguage: "hinglish",
      preferredDifficulty: "intermediate",
      preferredCategory: "workplace_communication",
      englishProficiencyLevel: "upper_intermediate",
      speakingGoals: ["HR Interviews", "Clear explanations"],
      onboardingCompleted: true,
    });
  });

  it("updates displayName, preferredLanguage, preferredDifficulty, and preferredCategory via PATCH", async () => {
    mockGetOrCreateProfile.mockResolvedValueOnce({ id: USER_ID });
    mockUpdateOwnProfile.mockResolvedValueOnce({
      id: USER_ID,
      display_name: "Aarav S.",
      preferred_language: "hi-IN",
      preferred_difficulty: "advanced",
      preferred_category: "college_viva",
      english_proficiency_level: null,
      created_at: "2026-11-29T00:00:00Z",
      updated_at: "2026-11-29T02:00:00Z",
    });

    const { PATCH } = await import("@/app/api/profile/route");
    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: "Aarav S.",
          preferred_language: "hi-IN",
          preferred_difficulty: "advanced",
          preferred_category: "college_viva",
        }),
      }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mockUpdateOwnProfile).toHaveBeenCalledWith(expect.anything(), USER_ID, {
      display_name: "Aarav S.",
      preferred_language: "hi-IN",
      preferred_difficulty: "advanced",
      preferred_category: "college_viva",
    });
    expect(body.data.preferredDifficulty).toBe("advanced");
    expect(body.data.preferredLanguage).toBe("hi-IN");
  });

  it("rejects invalid preference values and unknown ownership fields with 400", async () => {
    const { PATCH } = await import("@/app/api/profile/route");

    const badLang = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_language: "fr-FR" }),
      }),
    );
    expect(badLang.status).toBe(400);
    expect((await badLang.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const badOwnership = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "22222222-2222-4222-8222-222222222222" }),
      }),
    );
    expect(badOwnership.status).toBe(400);
    expect((await badOwnership.json()).error.code).toBe(
      ERROR_CODES.VALIDATION_ERROR,
    );
  });

  it("updates speaking_goals (empty, valid, and exactly 10), onboarding_completed, and english_proficiency_level via PATCH", async () => {
    const tenGoals = Array.from({ length: 10 }, (_, i) => `Goal ${i + 1}`);
    mockGetOrCreateProfile.mockResolvedValue({ id: USER_ID });
    mockUpdateOwnProfile
      .mockResolvedValueOnce({
        id: USER_ID,
        display_name: "Aarav",
        preferred_language: "en-IN",
        preferred_difficulty: "beginner",
        preferred_category: null,
        english_proficiency_level: "intermediate",
        speaking_goals: tenGoals,
        onboarding_completed: true,
        created_at: "2026-11-29T00:00:00Z",
        updated_at: "2026-12-05T00:00:00Z",
      })
      .mockResolvedValueOnce({
        id: USER_ID,
        display_name: "Aarav",
        preferred_language: "en-IN",
        preferred_difficulty: "beginner",
        preferred_category: null,
        english_proficiency_level: "intermediate",
        speaking_goals: [],
        onboarding_completed: false,
        created_at: "2026-11-29T00:00:00Z",
        updated_at: "2026-12-05T00:01:00Z",
      });

    const { PATCH } = await import("@/app/api/profile/route");

    const resTen = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speaking_goals: tenGoals,
          onboarding_completed: true,
          english_proficiency_level: "intermediate",
        }),
      }),
    );
    const bodyTen = await resTen.json();

    expect(resTen.status).toBe(200);
    expect(bodyTen.data.speakingGoals).toEqual(tenGoals);
    expect(bodyTen.data.onboardingCompleted).toBe(true);
    expect(bodyTen.data.englishProficiencyLevel).toBe("intermediate");

    const resEmpty = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speaking_goals: [],
          onboarding_completed: false,
        }),
      }),
    );
    const bodyEmpty = await resEmpty.json();

    expect(resEmpty.status).toBe(200);
    expect(bodyEmpty.data.speakingGoals).toEqual([]);
    expect(bodyEmpty.data.onboardingCompleted).toBe(false);
  });

  it("rejects more than 10 speaking_goals, duplicate goals, blank goals, and invalid onboarding_completed with 400", async () => {
    const { PATCH } = await import("@/app/api/profile/route");

    const elevenGoals = Array.from({ length: 11 }, (_, i) => `Goal ${i + 1}`);
    const tooManyRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaking_goals: elevenGoals }),
      }),
    );
    expect(tooManyRes.status).toBe(400);
    expect((await tooManyRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const duplicateRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaking_goals: ["Clarity", "clarity"] }),
      }),
    );
    expect(duplicateRes.status).toBe(400);
    expect((await duplicateRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const blankRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ speaking_goals: ["   "] }),
      }),
    );
    expect(blankRes.status).toBe(400);
    expect((await blankRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const badBoolRes = await PATCH(
      new NextRequest("http://localhost:3000/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboarding_completed: "yes" }),
      }),
    );
    expect(badBoolRes.status).toBe(400);
    expect((await badBoolRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });
});

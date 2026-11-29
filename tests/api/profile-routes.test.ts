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
      english_proficiency_level: null,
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
});

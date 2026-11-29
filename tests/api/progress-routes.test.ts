import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetUserProgressDashboard = vi.fn();

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
      },
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/services/progress.service", () => ({
  getUserProgressDashboard: mockGetUserProgressDashboard,
}));

describe("GET /api/progress", () => {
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
  });

  afterEach(() => {
    process.env = ORIGINAL_ENV;
  });

  it("returns 401 when no user session exists", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { GET } = await import("@/app/api/progress/route");
    const response = await GET(new NextRequest("http://localhost:3000/api/progress"));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
  });

  it("returns 400 when tzOffset is invalid", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });

    const { GET } = await import("@/app/api/progress/route");
    const response = await GET(
      new NextRequest("http://localhost:3000/api/progress?tzOffset=9999"),
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("returns 200 with progress dashboard data and passes tzOffsetMinutes", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });

    const mockDashboard = {
      summary: {
        totalCompletedSessions: 2,
        totalPracticeSeconds: 85,
        averageOverallScore: 78,
        distinctPracticeDays: 2,
        currentStreakDays: 2,
        bestStreakDays: 2,
      },
      scoreTrend: [],
      skillAverages: [],
      topStrengths: [],
      topImprovementAreas: [],
      lowestSkill: null,
      categoryBreakdown: [],
      difficultyBreakdown: [],
      recentActivity: [],
      nextFocus: [],
      untaggedDifficultySessionCount: 0,
    };
    mockGetUserProgressDashboard.mockResolvedValue(mockDashboard);

    const { GET } = await import("@/app/api/progress/route");
    const response = await GET(
      new NextRequest("http://localhost:3000/api/progress?tzOffset=-330"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockDashboard);
    expect(mockGetUserProgressDashboard).toHaveBeenCalledWith(
      expect.anything(),
      USER_ID,
      { tzOffsetMinutes: -330 },
    );
  });
});

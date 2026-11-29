import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetUserLearningPath = vi.fn();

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

vi.mock("@/lib/services/learning-path.service", () => ({
  getUserLearningPath: mockGetUserLearningPath,
}));

describe("GET /api/learning-path", () => {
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

  it("returns 401 when unauthenticated", async () => {
    mockHasAuthCookies = false;
    mockGetUser.mockResolvedValue({
      data: { user: null },
      error: new AuthSessionMissingError(),
    });

    const { GET } = await import("@/app/api/learning-path/route");
    const response = await GET(
      new NextRequest("http://localhost:3000/api/learning-path"),
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.UNAUTHENTICATED);
  });

  it("returns 200 with learning path data for guest and registered users", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: true } },
      error: null,
    });

    const mockPath = {
      profile: { evidenceCount: 2, confidenceLevel: "emerging" },
      recommendations: [],
      dailyPlan: { title: "Practice clarity" },
    };
    mockGetUserLearningPath.mockResolvedValue(mockPath);

    const { GET } = await import("@/app/api/learning-path/route");
    const response = await GET(
      new NextRequest("http://localhost:3000/api/learning-path"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data).toEqual(mockPath);
    expect(mockGetUserLearningPath).toHaveBeenCalledWith(
      expect.anything(),
      USER_ID,
    );
  });

  it("returns 500 when the learning path service fails", async () => {
    const { AppError } = await import("@/lib/utils/errors");
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, is_anonymous: false } },
      error: null,
    });
    mockGetUserLearningPath.mockRejectedValue(
      new AppError(ERROR_CODES.DATABASE_UNAVAILABLE, "DB down", 500),
    );

    const { GET } = await import("@/app/api/learning-path/route");
    const response = await GET(
      new NextRequest("http://localhost:3000/api/learning-path"),
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(ERROR_CODES.DATABASE_UNAVAILABLE);
  });
});

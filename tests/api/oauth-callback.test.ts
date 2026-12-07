import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockExchangeCodeForSession = vi.fn();
const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        exchangeCodeForSession: mockExchangeCodeForSession,
        getUser: mockGetUser,
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: mockMaybeSingle,
          }),
        }),
      }),
    },
    hasAuthCookies: false,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

describe("GET /auth/callback", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    vi.clearAllMocks();
    mockExchangeCodeForSession.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("redirects incomplete-onboarding OAuth user to /onboarding", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
    });
    mockMaybeSingle.mockResolvedValue({
      data: { onboarding_completed: false },
      error: null,
    });

    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=abc&next=/progress"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/onboarding");
  });

  it("redirects completed-onboarding OAuth user to sanitized next destination", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
    });
    mockMaybeSingle.mockResolvedValue({
      data: { onboarding_completed: true },
      error: null,
    });

    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=abc&next=/progress"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/progress");
  });

  it("rejects open redirect destinations and falls back to /progress", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
    });
    mockMaybeSingle.mockResolvedValue({
      data: { onboarding_completed: true },
      error: null,
    });

    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=abc&next=//evil.com"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/progress");
  });

  it("redirects to /login?error=oauth_failed when code is missing", async () => {
    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(new NextRequest("http://localhost:3000/auth/callback"));

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/login?error=oauth_failed",
    );
  });

  it("preserves /reset-password destination for password recovery even if onboarding is incomplete", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
    });
    mockMaybeSingle.mockResolvedValue({
      data: { onboarding_completed: false },
      error: null,
    });

    const { GET } = await import("@/app/auth/callback/route");
    const res = await GET(
      new NextRequest("http://localhost:3000/auth/callback?code=abc&next=/reset-password"),
    );

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/reset-password");
  });
});

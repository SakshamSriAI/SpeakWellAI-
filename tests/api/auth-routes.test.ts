import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";
import { sanitizeRedirectPath } from "@/lib/validations/auth";

const GUEST_USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockUpdateUser = vi.fn();
const mockSignUp = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignOut = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);
const mockGetOrCreateProfile = vi.fn();
const mockUpdateOwnProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
        updateUser: mockUpdateUser,
        signUp: mockSignUp,
        signInWithPassword: mockSignInWithPassword,
        signOut: mockSignOut,
      },
    },
    hasAuthCookies: true,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/services/practice.service", () => ({
  getOrCreateProfile: mockGetOrCreateProfile,
  updateOwnProfile: mockUpdateOwnProfile,
}));

const mockAdminClient = { from: vi.fn() };
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: vi.fn(() => mockAdminClient),
}));

describe("Optional Auth API routes", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    };
    vi.clearAllMocks();
    mockSignOut.mockResolvedValue({ error: null });
    mockGetOrCreateProfile.mockResolvedValue({ id: GUEST_USER_ID });
    mockUpdateOwnProfile.mockResolvedValue({ id: GUEST_USER_ID });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("upgrades an anonymous guest in-place via updateUser preserving user.id", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: GUEST_USER_ID, is_anonymous: true } },
      error: null,
    });
    mockUpdateUser.mockResolvedValueOnce({
      data: {
        user: {
          id: GUEST_USER_ID,
          is_anonymous: false,
          email: "aarav@example.com",
          email_confirmed_at: "2026-11-29T10:00:00Z",
        },
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/signup/route");
    const res = await POST(
      new NextRequest("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Aarav",
          email: "aarav@example.com",
          password: "password123",
        }),
      }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.upgradedFromGuest).toBe(true);
    expect(body.data.user.id).toBe(GUEST_USER_ID);
    expect(mockUpdateUser).toHaveBeenCalledWith(
      {
        email: "aarav@example.com",
        password: "password123",
        data: { display_name: "Aarav" },
      },
      { emailRedirectTo: "http://localhost:3000/auth/callback?next=%2Fonboarding" },
    );
    expect(mockUpdateOwnProfile).toHaveBeenCalledWith(
      expect.anything(),
      GUEST_USER_ID,
      { display_name: "Aarav" },
    );
  });

  it("creates a new account when no anonymous session exists and validates inputs", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: null },
      error: null,
    });
    mockSignUp.mockResolvedValueOnce({
      data: {
        user: {
          id: "22222222-2222-4222-8222-222222222222",
          is_anonymous: false,
          email: "newuser@example.com",
        },
        session: { access_token: "tok" },
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/signup/route");
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "newuser@example.com",
          password: "password123",
        }),
      }),
    );
    expect(okRes.status).toBe(201);
    expect((await okRes.json()).data.upgradedFromGuest).toBe(false);
    expect(mockSignUp).toHaveBeenCalledWith({
      email: "newuser@example.com",
      password: "password123",
      options: {
        emailRedirectTo: "http://localhost:3000/auth/callback?next=%2Fonboarding",
      },
    });

    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "not-an-email",
          password: "short",
        }),
      }),
    );
    expect(badRes.status).toBe(400);
    expect((await badRes.json()).error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });

  it("logs in with valid credentials and returns friendly 401 on invalid credentials", async () => {
    mockSignInWithPassword
      .mockResolvedValueOnce({
        data: {
          user: {
            id: GUEST_USER_ID,
            is_anonymous: false,
            email: "aarav@example.com",
            user_metadata: { display_name: "Aarav" },
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: "Invalid login credentials", status: 400 },
      });

    const { POST } = await import("@/app/api/auth/login/route");

    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "aarav@example.com",
          password: "password123",
        }),
      }),
    );
    const okBody = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okBody.data.user.displayName).toBe("Aarav");

    const failRes = await POST(
      new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "aarav@example.com",
          password: "wrong-password",
        }),
      }),
    );
    const failBody = await failRes.json();
    expect(failRes.status).toBe(401);
    expect(failBody.error.code).toBe(ERROR_CODES.AUTH_FAILED);
    expect(failBody.error.message).toBe("Invalid email or password.");
  });

  it("logs out cleanly via local scope signOut", async () => {
    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(
      new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
      }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.loggedOut).toBe(true);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("prevents open redirects in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("//evil.com")).toBe("/practice");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/practice");
    expect(sanitizeRedirectPath("/practice\r\nLocation: https://evil.com")).toBe("/practice");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/practice");
    expect(sanitizeRedirectPath("/practice/session")).toBe("/practice/session");
  });

  it("persists signup preferences when email confirmation is required", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    mockSignUp.mockResolvedValueOnce({
      data: {
        user: {
          id: "22222222-2222-4222-8222-222222222222",
          email: "priya@example.com",
          identities: [{ id: "id-1" }],
        },
        session: null,
      },
      error: null,
    });

    const { POST } = await import("@/app/api/auth/signup/route");
    const res = await POST(
      new NextRequest("http://localhost:3000/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "priya@example.com",
          password: "password123",
          name: "Priya",
          preferences: {
            preferred_language: "hinglish",
            preferred_difficulty: "intermediate",
            preferred_category: "hr_interview",
          },
        }),
      }),
    );

    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.data.requiresEmailConfirmation).toBe(true);
    expect(mockGetOrCreateProfile).toHaveBeenCalledWith(
      mockAdminClient,
      "22222222-2222-4222-8222-222222222222",
    );
    expect(mockUpdateOwnProfile).toHaveBeenCalledWith(
      mockAdminClient,
      "22222222-2222-4222-8222-222222222222",
      {
        display_name: "Priya",
        preferred_language: "hinglish",
        preferred_difficulty: "intermediate",
        preferred_category: "hr_interview",
      },
    );
  });
});

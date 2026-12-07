import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const USER_ID = "11111111-1111-4111-8111-111111111111";

const mockGetUser = vi.fn();
const mockUpdateUser = vi.fn();
const mockResetPasswordForEmail = vi.fn();
const mockSignOut = vi.fn();
const mockDeleteUser = vi.fn();
const mockApplyToResponse = vi.fn(<T extends NextResponse>(res: T) => res);

let mockHasAuthCookies = true;

vi.mock("@/lib/supabase/server", () => ({
  createRouteHandlerSupabaseClient: vi.fn(async () => ({
    supabase: {
      auth: {
        getUser: mockGetUser,
        updateUser: mockUpdateUser,
        resetPasswordForEmail: mockResetPasswordForEmail,
        signOut: mockSignOut,
      },
    },
    hasAuthCookies: mockHasAuthCookies,
    getResponseHeaders: () => ({}),
    applyToResponse: mockApplyToResponse,
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: vi.fn(() => ({
    auth: {
      admin: {
        deleteUser: mockDeleteUser,
      },
    },
  })),
}));

describe("Account deletion & password recovery API routes", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    };
    mockHasAuthCookies = true;
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({
      data: { user: { id: USER_ID, email: "aarav@example.com", is_anonymous: false } },
      error: null,
    });
    mockSignOut.mockResolvedValue({ error: null });
    mockDeleteUser.mockResolvedValue({ data: { user: null }, error: null });
    mockResetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    mockUpdateUser.mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe("DELETE /api/account", () => {
    it("rejects unauthenticated requests with 401", async () => {
      mockHasAuthCookies = false;
      mockGetUser.mockResolvedValue({
        data: { user: null },
        error: new AuthSessionMissingError(),
      });

      const { DELETE } = await import("@/app/api/account/route");
      const res = await DELETE(
        new NextRequest("http://localhost:3000/api/account", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "DELETE" }),
        }),
      );

      expect(res.status).toBe(401);
      expect(mockDeleteUser).not.toHaveBeenCalled();
    });

    it("requires exact DELETE confirmation and deletes only the authenticated user", async () => {
      const { DELETE } = await import("@/app/api/account/route");

      const badConfirm = await DELETE(
        new NextRequest("http://localhost:3000/api/account", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "NO" }),
        }),
      );
      expect(badConfirm.status).toBe(400);
      expect(mockDeleteUser).not.toHaveBeenCalled();

      const okRes = await DELETE(
        new NextRequest("http://localhost:3000/api/account", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "DELETE" }),
        }),
      );
      const body = await okRes.json();

      expect(okRes.status).toBe(200);
      expect(body.data).toEqual({ deleted: true });
      expect(mockDeleteUser).toHaveBeenCalledWith(USER_ID);
      expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("returns 502 and preserves session cookies if deleteUser fails", async () => {
      mockDeleteUser.mockResolvedValueOnce({
        data: null,
        error: { message: "Admin error" },
      });

      const { DELETE } = await import("@/app/api/account/route");
      const res = await DELETE(
        new NextRequest("http://localhost:3000/api/account", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ confirm: "DELETE" }),
        }),
      );

      expect(res.status).toBe(502);
      expect((await res.json()).error.code).toBe(ERROR_CODES.AUTH_SERVICE_UNAVAILABLE);
      expect(mockSignOut).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/auth/forgot-password & /api/auth/reset-password", () => {
    it("sends resetPasswordForEmail with /auth/callback?next=%2Freset-password and hides non-existent emails", async () => {
      const { POST } = await import("@/app/api/auth/forgot-password/route");
      const res = await POST(
        new NextRequest("http://localhost:3000/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "aarav@example.com" }),
        }),
      );

      expect(res.status).toBe(200);
      expect((await res.json()).data).toEqual({ sent: true });
      expect(mockResetPasswordForEmail).toHaveBeenCalledWith(
        "aarav@example.com",
        { redirectTo: "http://localhost:3000/auth/callback?next=%2Freset-password" },
      );
    });

    it("updates password via POST /api/auth/reset-password for authenticated recovery session", async () => {
      const { POST } = await import("@/app/api/auth/reset-password/route");

      const shortRes = await POST(
        new NextRequest("http://localhost:3000/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "short" }),
        }),
      );
      expect(shortRes.status).toBe(400);

      const okRes = await POST(
        new NextRequest("http://localhost:3000/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "new-strong-password" }),
        }),
      );
      expect(okRes.status).toBe(200);
      expect((await okRes.json()).data).toEqual({ updated: true });
      expect(mockUpdateUser).toHaveBeenCalledWith({
        password: "new-strong-password",
      });
    });

    it("rejects anonymous guest sessions in POST /api/auth/reset-password", async () => {
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: USER_ID, is_anonymous: true } },
        error: null,
      });

      const { POST } = await import("@/app/api/auth/reset-password/route");
      const res = await POST(
        new NextRequest("http://localhost:3000/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: "new-strong-password" }),
        }),
      );

      expect(res.status).toBe(403);
      expect(mockUpdateUser).not.toHaveBeenCalled();
    });
  });
});

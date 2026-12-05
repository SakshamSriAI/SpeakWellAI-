import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetUser = vi.fn();
const mockCreateServerClient = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: mockCreateServerClient,
}));

describe("Next.js 16 proxy session helper", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("passes through safely when public Supabase env variables are missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");
    const request = new NextRequest("http://localhost:3000/");
    const response = await updateSupabaseSession(request);

    expect(response.status).toBe(200);
    expect(mockCreateServerClient).not.toHaveBeenCalled();
  });

  it("preserves cookies and cache headers across multiple setAll invocations", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockCreateServerClient.mockImplementation((_url, _key, options) => {
      // First setAll sends Cache-Control headers and clears an old chunk.
      options.cookies.setAll(
        [
          {
            name: "sb-speakwell-auth-token.0",
            value: "",
            options: { path: "/", maxAge: 0 },
          },
        ],
        {
          "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
          Pragma: "no-cache",
        },
      );
      // Subsequent setAll has empty headers (matching @supabase/ssr hasSentHeaders behavior).
      options.cookies.setAll(
        [
          {
            name: "sb-speakwell-auth-token",
            value: "refreshed-cookie",
            options: { path: "/", httpOnly: false, secure: true },
          },
        ],
        {},
      );
      return {
        auth: {
          getUser: mockGetUser,
        },
      };
    });

    const { proxy } = await import("@/proxy");
    const request = new NextRequest("http://localhost:3000/", {
      headers: {
        cookie: "sb-speakwell-auth-token.0=stale",
        "x-forwarded-proto": "https",
      },
    });
    const response = await proxy(request);

    expect(mockGetUser).toHaveBeenCalledOnce();
    expect(response.headers.get("cache-control")).toBe(
      "private, no-cache, no-store, must-revalidate, max-age=0",
    );
    expect(response.headers.get("pragma")).toBe("no-cache");
    expect(response.cookies.get("sb-speakwell-auth-token")?.value).toBe(
      "refreshed-cookie",
    );
    expect(
      response.headers
        .getSetCookie()
        .some((c) => c.startsWith("sb-speakwell-auth-token.0=;")),
    ).toBe(true);
  });

  it("does not crash page requests if Supabase auth refresh throws", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    mockGetUser.mockRejectedValue(new Error("Network error"));
    mockCreateServerClient.mockReturnValue({
      auth: {
        getUser: mockGetUser,
      },
    });

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");
    const response = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/"),
    );

    expect(response.status).toBe(200);
  });

  it("redirects unauthenticated users from /progress, /profile, and /onboarding while allowing /practice, /login, /signup", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const mockFrom = vi.fn();
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockCreateServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: mockFrom,
    });

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");

    for (const protectedPath of ["/progress", "/profile", "/onboarding"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${protectedPath}`),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe(
        `http://localhost:3000/login?next=${encodeURIComponent(protectedPath)}`,
      );
    }

    for (const publicPath of ["/practice", "/login", "/signup"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${publicPath}`),
      );
      expect(res.status).toBe(200);
    }

    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("preserves guest workflow on /practice, /progress, /profile, /signup and avoids forcing onboarding", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const mockFrom = vi.fn();
    mockGetUser.mockResolvedValue({
      data: { user: { id: "guest-1", is_anonymous: true } },
      error: null,
    });
    mockCreateServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: mockFrom,
    });

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");

    for (const guestPath of ["/practice", "/progress", "/profile", "/signup", "/login"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${guestPath}`),
      );
      expect(res.status).toBe(200);
    }

    const onboardingRes = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/onboarding"),
    );
    expect(onboardingRes.status).toBe(307);
    expect(onboardingRes.headers.get("location")).toBe(
      "http://localhost:3000/signup?next=%2Fonboarding",
    );
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("enforces onboarding redirect matrix for registered users with incomplete vs completed onboarding", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    let onboardingCompleted = false;
    const mockMaybeSingle = vi.fn(async () => ({
      data: { onboarding_completed: onboardingCompleted },
      error: null,
    }));
    const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
    const mockSelect = vi.fn(() => ({ eq: mockEq }));
    const mockFrom = vi.fn(() => ({ select: mockSelect }));

    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
      error: null,
    });
    mockCreateServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: mockFrom,
    });

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");

    // Incomplete onboarding: /progress, /profile, /login, /signup -> /onboarding; /onboarding & /practice -> 200
    for (const path of ["/progress", "/profile", "/login", "/signup"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${path}`),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/onboarding");
    }
    expect(
      (await updateSupabaseSession(new NextRequest("http://localhost:3000/onboarding"))).status,
    ).toBe(200);
    expect(
      (await updateSupabaseSession(new NextRequest("http://localhost:3000/practice"))).status,
    ).toBe(200);

    // Completed onboarding: /onboarding, /login, /signup -> /progress; /progress, /profile, /practice -> 200
    onboardingCompleted = true;
    for (const path of ["/onboarding", "/login", "/signup"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${path}`),
      );
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("http://localhost:3000/progress");
    }
    for (const path of ["/progress", "/profile", "/practice"]) {
      const res = await updateSupabaseSession(
        new NextRequest(`http://localhost:3000${path}`),
      );
      expect(res.status).toBe(200);
    }

    // Invalid external redirect on /login?next=//evil.com falls back safely to /progress
    const evilNextRes = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/login?next=//evil.com"),
    );
    expect(evilNextRes.status).toBe(307);
    expect(evilNextRes.headers.get("location")).toBe("http://localhost:3000/progress");
  });

  it("fails open safely on /progress and /profile when profile lookup errors", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const mockMaybeSingle = vi.fn(async () => ({
      data: null,
      error: { message: "column onboarding_completed does not exist" },
    }));
    const mockFrom = vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: mockMaybeSingle }) }),
    }));

    mockGetUser.mockResolvedValue({
      data: { user: { id: "user-1", is_anonymous: false } },
      error: null,
    });
    mockCreateServerClient.mockReturnValue({
      auth: { getUser: mockGetUser },
      from: mockFrom,
    });

    const { updateSupabaseSession } = await import("@/lib/supabase/proxy");
    const progressRes = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/progress"),
    );
    expect(progressRes.status).toBe(200);
  });
});

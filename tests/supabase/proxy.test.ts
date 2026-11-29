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
});

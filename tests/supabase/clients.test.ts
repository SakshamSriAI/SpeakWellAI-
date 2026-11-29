import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";

const mockCreateBrowserClient = vi.fn(() => ({ kind: "browser" }));
const mockCreateServerClient = vi.fn();
const mockCreateClient = vi.fn(() => ({ kind: "admin" }));
const mockCookies = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: mockCreateBrowserClient,
  createServerClient: mockCreateServerClient,
}));

vi.mock("@supabase/supabase-js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@supabase/supabase-js")>();
  return {
    ...actual,
    createClient: mockCreateClient,
  };
});

vi.mock("next/headers", () => ({
  cookies: mockCookies,
}));

describe("Supabase client factories", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    };
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  it("initializes the browser client using only public Supabase config and sets secure on HTTPS", async () => {
    const { createBrowserSupabaseClient } = await import("@/lib/supabase/client");

    const httpClient = createBrowserSupabaseClient();
    expect(httpClient).toEqual({ kind: "browser" });
    expect(mockCreateBrowserClient).toHaveBeenCalledWith(
      "https://speakwell.supabase.co",
      "anon-key",
    );

    vi.stubGlobal("window", { location: { protocol: "https:" } });
    createBrowserSupabaseClient();
    expect(mockCreateBrowserClient).toHaveBeenLastCalledWith(
      "https://speakwell.supabase.co",
      "anon-key",
      { cookieOptions: { secure: true } },
    );
  });

  it("initializes the server-only admin client with non-persisting auth options", async () => {
    const { createAdminSupabaseClient } = await import("@/lib/supabase/admin");
    const client = createAdminSupabaseClient();

    expect(client).toEqual({ kind: "admin" });
    expect(mockCreateClient).toHaveBeenCalledWith(
      "https://speakwell.supabase.co",
      "service-role-key",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      },
    );

    vi.stubGlobal("window", {});
    expect(() => createAdminSupabaseClient()).toThrowError(
      expect.objectContaining({ code: ERROR_CODES.FORBIDDEN_CLIENT_USAGE }),
    );
  });

  it("detects Supabase auth cookies including chunked and hyphenated project refs", async () => {
    const { hasSupabaseAuthCookies } = await import("@/lib/supabase/server");

    expect(hasSupabaseAuthCookies([])).toBe(false);
    expect(hasSupabaseAuthCookies([{ name: "theme", value: "dark" }])).toBe(false);
    expect(
      hasSupabaseAuthCookies([{ name: "sb-localhost-auth-token", value: "" }]),
    ).toBe(false);
    expect(
      hasSupabaseAuthCookies([{ name: "sb-localhost-auth-token", value: "base64-abc" }]),
    ).toBe(true);
    expect(
      hasSupabaseAuthCookies([{ name: "sb-my-custom-ref-auth-token.0", value: "chunk-0" }]),
    ).toBe(true);
  });

  it("writes cookies and cache headers directly onto NextResponse and respects HTTPS proxy proto", async () => {
    mockCreateServerClient.mockImplementation((_url, _key, options) => {
      options.cookies.setAll(
        [
          {
            name: "sb-speakwell-auth-token.0",
            value: "",
            options: { path: "/", maxAge: 0 },
          },
          {
            name: "sb-speakwell-auth-token",
            value: "new-cookie",
            options: { path: "/", sameSite: "lax", secure: true },
          },
        ],
        { "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0" },
      );
      return { kind: "route-server" };
    });

    const { createRouteHandlerSupabaseClient } = await import("@/lib/supabase/server");
    const request = new NextRequest("http://localhost:3000/api/session", {
      headers: {
        cookie: "sb-speakwell-auth-token=old; sb-speakwell-auth-token.0=old0",
        "x-forwarded-proto": "https",
      },
    });

    const context = await createRouteHandlerSupabaseClient(request);
    expect(context.hasAuthCookies).toBe(true);
    expect(mockCreateServerClient).toHaveBeenCalledWith(
      "https://speakwell.supabase.co",
      "anon-key",
      expect.objectContaining({
        cookieOptions: { secure: true },
      }),
    );

    const response = context.applyToResponse(NextResponse.json({ ok: true }));
    expect(response.headers.get("cache-control")).toBe(
      "private, no-cache, no-store, must-revalidate, max-age=0",
    );
    expect(response.cookies.get("sb-speakwell-auth-token")?.value).toBe("new-cookie");

    const setCookies = response.headers.getSetCookie();
    expect(setCookies.some((c) => c.startsWith("sb-speakwell-auth-token.0=;"))).toBe(true);
    expect(setCookies.some((c) => c.includes("Expires=Thu, 01 Jan 1970"))).toBe(true);
  });
});

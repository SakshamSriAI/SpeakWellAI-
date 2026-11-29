import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

function createTestJwt(sub: string, expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url",
  );
  const payload = Buffer.from(
    JSON.stringify({
      sub,
      aud: "authenticated",
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds,
      is_anonymous: true,
    }),
  ).toString("base64url");
  return `${header}.${payload}.test-signature`;
}

function buildCookieHeader(setCookies: string[]): string {
  return setCookies
    .map((entry) => entry.split(";")[0]?.trim())
    .filter((pair): pair is string => Boolean(pair && !pair.endsWith("=")))
    .join("; ");
}

describe("Supabase SSR cookie persistence integration", () => {
  const ORIGINAL_ENV = { ...process.env };
  const ORIGINAL_FETCH = globalThis.fetch;

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwelltest.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
    };
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    globalThis.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  it("sets Set-Cookie on POST /api/session, persists across GET/proxy, avoids duplicates, and clears expired cookies", async () => {
    const guestId = "22222222-2222-4222-8222-222222222222";
    const freshJwt = createTestJwt(guestId, 3600);
    const guestUser = {
      id: guestId,
      aud: "authenticated",
      role: "authenticated",
      email: "",
      phone: "",
      app_metadata: {},
      user_metadata: { account_tier: "guest", created_via: "web_guest_session" },
      identities: [],
      created_at: "2026-11-29T08:00:00.000Z",
      is_anonymous: true,
    };

    let signupCalls = 0;
    let userCalls = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.endsWith("/auth/v1/signup")) {
        signupCalls += 1;
        return new Response(
          JSON.stringify({
            access_token: freshJwt,
            token_type: "bearer",
            expires_in: 3600,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            refresh_token: "refresh-token-123",
            user: guestUser,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (url.endsWith("/auth/v1/user")) {
        userCalls += 1;
        const authHeader = new Headers(init?.headers).get("authorization");
        if (authHeader === `Bearer ${freshJwt}`) {
          return new Response(JSON.stringify(guestUser), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        return new Response(
          JSON.stringify({
            error: "session_expired",
            error_description: "Session expired",
            msg: "Session expired",
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ error: "unexpected_fetch" }), { status: 500 });
    }) as typeof fetch;

    const { GET, POST } = await import("@/app/api/session/route");
    const { proxy } = await import("@/proxy");

    // 1. Initialize guest session -> sets real sb-speakwelltest-auth-token cookie on response
    const initResponse = await POST(
      new NextRequest("https://speakwell.ai/api/session", {
        method: "POST",
        headers: { "x-forwarded-proto": "https" },
      }),
    );
    const initBody = (await initResponse.json()) as {
      success: boolean;
      data: { created: boolean; user: { id: string } };
    };

    expect(initResponse.status).toBe(201);
    expect(initBody.success).toBe(true);
    expect(initBody.data.created).toBe(true);
    expect(initBody.data.user.id).toBe(guestId);
    expect(signupCalls).toBe(1);

    const initSetCookies = initResponse.headers.getSetCookie();
    expect(
      initSetCookies.some(
        (cookie) =>
          cookie.startsWith("sb-speakwelltest-auth-token=") &&
          cookie.includes("Secure") &&
          cookie.includes("SameSite=lax"),
      ),
    ).toBe(true);
    expect(JSON.stringify(initBody)).not.toContain(freshJwt);
    expect(JSON.stringify(initBody)).not.toContain("refresh-token-123");

    const cookieHeader = buildCookieHeader(initSetCookies);
    expect(cookieHeader).toContain("sb-speakwelltest-auth-token=");

    // 2. Page navigation / refresh through proxy preserves the session cleanly
    const proxyResponse = await proxy(
      new NextRequest("https://speakwell.ai/", {
        headers: {
          cookie: cookieHeader,
          "x-forwarded-proto": "https",
        },
      }),
    );
    expect(proxyResponse.status).toBe(200);

    // 3. Subsequent GET /api/session identifies the persisted guest session
    const statusResponse = await GET(
      new NextRequest("https://speakwell.ai/api/session", {
        headers: {
          cookie: cookieHeader,
          "x-forwarded-proto": "https",
        },
      }),
    );
    const statusBody = (await statusResponse.json()) as {
      success: boolean;
      data: { authenticated: boolean; status: string; isGuest: boolean; user: { id: string } };
    };
    expect(statusResponse.status).toBe(200);
    expect(statusBody.data).toMatchObject({
      authenticated: true,
      status: "guest",
      isGuest: true,
      user: { id: guestId },
    });

    // 4. Subsequent POST /api/session reuses the existing session without creating a duplicate guest
    const reuseResponse = await POST(
      new NextRequest("https://speakwell.ai/api/session", {
        method: "POST",
        headers: {
          cookie: cookieHeader,
          "x-forwarded-proto": "https",
        },
      }),
    );
    const reuseBody = (await reuseResponse.json()) as {
      data: { created: boolean; user: { id: string } };
    };
    expect(reuseResponse.status).toBe(200);
    expect(reuseBody.data.created).toBe(false);
    expect(reuseBody.data.user.id).toBe(guestId);
    expect(signupCalls).toBe(1);
    expect(userCalls).toBeGreaterThanOrEqual(2);

    // 5. Corrupted/expired cookie on GET /api/session returns 401 and clears the stale cookie
    const expiredResponse = await GET(
      new NextRequest("https://speakwell.ai/api/session", {
        headers: {
          cookie: "sb-speakwelltest-auth-token=corrupted-stale-session",
          "x-forwarded-proto": "https",
        },
      }),
    );
    const expiredBody = (await expiredResponse.json()) as {
      success: boolean;
      error: { code: string };
    };
    expect(expiredResponse.status).toBe(401);
    expect(expiredBody.success).toBe(false);
    expect(expiredBody.error.code).toBe("SESSION_EXPIRED");
    expect(
      expiredResponse.headers
        .getSetCookie()
        .some(
          (cookie) =>
            cookie.startsWith("sb-speakwelltest-auth-token=;") &&
            cookie.includes("Max-Age=0"),
        ),
    ).toBe(true);
  });
});

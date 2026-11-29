import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "@/lib/utils/errors";
import { resetRateLimiter } from "@/lib/utils/rate-limit";

const mockListUsers = vi.fn();
const mockCreateAdminSupabaseClient = vi.fn(() => ({
  auth: {
    admin: {
      listUsers: mockListUsers,
    },
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: mockCreateAdminSupabaseClient,
}));

function assertStandardEnvelope(body: Record<string, unknown>) {
  expect(typeof body.success).toBe("boolean");
  expect("data" in body).toBe(true);
  expect("error" in body).toBe(true);

  if (body.success === true) {
    expect(body.error).toBeNull();
    expect(body.data).not.toBeNull();
  } else {
    expect(body.data).toBeNull();
    expect(body.error).toEqual(
      expect.objectContaining({
        code: expect.any(String),
        message: expect.any(String),
      }),
    );
  }
}

describe("GET /api/health", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    resetRateLimiter();
    process.env = {
      ...ORIGINAL_ENV,
      NEXT_PUBLIC_SUPABASE_URL: "https://speakwell.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-secret-value",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-secret-value",
    };
    delete process.env.DEEPGRAM_API_KEY;
    delete process.env.GEMINI_API_KEY;
    vi.clearAllMocks();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.useRealTimers();
  });

  it("returns 200 healthy response without exposing vendor names, latencies, or secrets", async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });

    const { GET } = await import("@/app/api/health/route");
    const request = new NextRequest("http://localhost:3000/api/health");
    const response = await GET(request);
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    assertStandardEnvelope(body);

    expect(body.data).toEqual({
      status: "healthy",
      timestamp: expect.any(String),
      checks: {
        application: { status: "up" },
        backend: { status: "up" },
        environment: {
          status: "configured",
          core: "configured",
          optionalProviders: {
            speech: "not_configured",
            ai: "not_configured",
          },
        },
        database: {
          status: "connected",
        },
      },
    });

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("anon-key-secret-value");
    expect(serialized).not.toContain("service-role-secret-value");
    expect(serialized).not.toContain("speakwell.supabase.co");
    expect(serialized).not.toContain("deepgram");
    expect(serialized).not.toContain("gemini");
    expect(serialized).not.toContain("latencyMs");
  });

  it("reflects configured optional providers without exposing API keys", async () => {
    process.env.DEEPGRAM_API_KEY = "dg-secret-key";
    process.env.GEMINI_API_KEY = "gemini-secret-key";
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });

    const { GET } = await import("@/app/api/health/route");
    const response = await GET(new NextRequest("http://localhost:3000/api/health"));
    const body = (await response.json()) as {
      data: { checks: { environment: { optionalProviders: Record<string, string> } } };
    };

    expect(response.status).toBe(200);
    expect(body.data.checks.environment.optionalProviders).toEqual({
      speech: "configured",
      ai: "configured",
    });

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("dg-secret-key");
    expect(serialized).not.toContain("gemini-secret-key");
  });

  it("coalesces concurrent health checks so Admin API is not amplified", async () => {
    let resolveListUsers!: (value: { data: { users: [] }; error: null }) => void;
    mockListUsers.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveListUsers = resolve;
        }),
    );

    const { GET } = await import("@/app/api/health/route");
    const p1 = GET(new NextRequest("http://localhost:3000/api/health"));
    const p2 = GET(new NextRequest("http://localhost:3000/api/health"));

    await vi.waitFor(() => expect(mockListUsers).toHaveBeenCalledTimes(1));
    resolveListUsers({ data: { users: [] }, error: null });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(mockListUsers).toHaveBeenCalledTimes(1);
  });

  it("returns 503 CONFIGURATION_ERROR when required env variables are missing or invalid", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const { GET } = await import("@/app/api/health/route");
    const response = await GET(new NextRequest("http://localhost:3000/api/health"));
    const body = (await response.json()) as {
      success: boolean;
      data: null;
      error: { code: string; message: string };
    };

    expect(response.status).toBe(503);
    assertStandardEnvelope(body as unknown as Record<string, unknown>);
    expect(body.error.code).toBe(ERROR_CODES.CONFIGURATION_ERROR);
    expect(body.error.message).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(mockCreateAdminSupabaseClient).not.toHaveBeenCalled();
  });

  it("returns 503 DATABASE_UNAVAILABLE when Supabase returns an auth/database error", async () => {
    mockListUsers.mockResolvedValue({
      data: { users: [] },
      error: { message: "connection refused to postgres:5432", status: 500 },
    });

    const { GET } = await import("@/app/api/health/route");
    const response = await GET(new NextRequest("http://localhost:3000/api/health"));
    const body = (await response.json()) as {
      success: boolean;
      data: null;
      error: { code: string; message: string };
    };

    expect(response.status).toBe(503);
    assertStandardEnvelope(body as unknown as Record<string, unknown>);
    expect(body.error.code).toBe(ERROR_CODES.DATABASE_UNAVAILABLE);
    expect(body.error.message).not.toContain("postgres:5432");
  });

  it("returns 503 DATABASE_UNAVAILABLE when Supabase connectivity rejects or times out", async () => {
    mockListUsers.mockRejectedValue(new Error("ECONNREFUSED 127.0.0.1:54321"));

    const { GET } = await import("@/app/api/health/route");
    const response = await GET(new NextRequest("http://localhost:3000/api/health"));
    const body = (await response.json()) as {
      success: boolean;
      data: null;
      error: { code: string; message: string };
    };

    expect(response.status).toBe(503);
    assertStandardEnvelope(body as unknown as Record<string, unknown>);
    expect(body.error.code).toBe(ERROR_CODES.DATABASE_UNAVAILABLE);
    expect(body.error.message).not.toContain("ECONNREFUSED");

    vi.useFakeTimers();
    const { checkHealth } = await import("@/lib/services/health.service");
    const hangingClient = {
      auth: {
        admin: {
          listUsers: () => new Promise(() => {}),
        },
      },
    };

    const healthPromise = checkHealth({
      createAdminClient: () => hangingClient as never,
      timeoutMs: 250,
    });
    const assertion = expect(healthPromise).rejects.toMatchObject({
      code: ERROR_CODES.DATABASE_UNAVAILABLE,
      statusCode: 503,
    });

    await vi.advanceTimersByTimeAsync(250);
    await assertion;
  });

  it("enforces per-IP rate limiting with 429 RATE_LIMITED and Retry-After header", async () => {
    mockListUsers.mockResolvedValue({ data: { users: [] }, error: null });
    const { GET } = await import("@/app/api/health/route");

    for (let i = 0; i < 60; i += 1) {
      const res = await GET(
        new NextRequest("http://localhost:3000/api/health", {
          headers: { "x-forwarded-for": "203.0.113.10" },
        }),
      );
      expect(res.status).toBe(200);
    }

    const limitedRes = await GET(
      new NextRequest("http://localhost:3000/api/health", {
        headers: { "x-forwarded-for": "203.0.113.10" },
      }),
    );
    const body = (await limitedRes.json()) as Record<string, unknown>;

    expect(limitedRes.status).toBe(429);
    expect(Number(limitedRes.headers.get("retry-after"))).toBeGreaterThan(0);
    assertStandardEnvelope(body);
    expect((body.error as { code: string }).code).toBe(ERROR_CODES.RATE_LIMITED);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigurationError, ERROR_CODES } from "@/lib/utils/errors";
import {
  getAdminSupabaseEnv,
  getDeepgramEnv,
  getGeminiEnv,
  inspectEnvConfig,
  validatePhase1ServerEnv,
} from "@/lib/validations/env";
import {
  getPublicSupabaseEnv,
  hasPublicSupabaseEnv,
  isPrivilegedSupabaseKey,
} from "@/lib/validations/env.public";

const ORIGINAL_ENV = { ...process.env };

function createFakeJwt(role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString(
    "base64url",
  );
  const payload = Buffer.from(JSON.stringify({ role, iss: "supabase" })).toString(
    "base64url",
  );
  return `${header}.${payload}.signature`;
}

function setValidPhase1Env() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example-project.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = createFakeJwt("anon");
  process.env.SUPABASE_SERVICE_ROLE_KEY = createFakeJwt("service_role");
  delete process.env.DEEPGRAM_API_KEY;
  delete process.env.GEMINI_API_KEY;
}

describe("Environment validation", () => {
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV };
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.DEEPGRAM_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  it("validates public Supabase configuration for hosted and localhost URLs", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "  https://speakwell.supabase.co  ";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = `  ${createFakeJwt("anon")}  `;

    expect(hasPublicSupabaseEnv()).toBe(true);
    expect(getPublicSupabaseEnv()).toEqual({
      supabaseUrl: "https://speakwell.supabase.co",
      supabaseAnonKey: createFakeJwt("anon"),
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_demo_key";
    expect(hasPublicSupabaseEnv()).toBe(true);
    expect(getPublicSupabaseEnv().supabaseUrl).toBe("http://localhost:54321");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://speakwell.supabase.co/";
    expect(hasPublicSupabaseEnv()).toBe(true);
  });

  it("rejects Supabase URLs containing non-root paths, query strings, or hashes", () => {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_demo_key";

    for (const badUrl of [
      "https://speakwell.supabase.co/rest/v1/",
      "https://speakwell.supabase.co/auth/v1",
      "https://speakwell.supabase.co/?foo=bar",
      "https://speakwell.supabase.co/#section",
    ]) {
      process.env.NEXT_PUBLIC_SUPABASE_URL = badUrl;
      expect(hasPublicSupabaseEnv()).toBe(false);
      expect(() => getPublicSupabaseEnv()).toThrow(ConfigurationError);
    }
  });

  it("rejects missing, blank, or non-http public Supabase URLs", () => {
    expect(hasPublicSupabaseEnv()).toBe(false);
    expect(() => getPublicSupabaseEnv()).toThrow(ConfigurationError);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "ftp://invalid.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    expect(hasPublicSupabaseEnv()).toBe(false);
    expect(() => getPublicSupabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://valid.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "   ";

    expect(() => getPublicSupabaseEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it("blocks privileged service-role or secret keys from NEXT_PUBLIC_SUPABASE_ANON_KEY", () => {
    const serviceRoleJwt = createFakeJwt("service_role");
    expect(isPrivilegedSupabaseKey(serviceRoleJwt)).toBe(true);
    expect(isPrivilegedSupabaseKey("sb_secret_abc123")).toBe(true);
    expect(isPrivilegedSupabaseKey(createFakeJwt("anon"))).toBe(false);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://valid.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = serviceRoleJwt;

    expect(hasPublicSupabaseEnv()).toBe(false);
    expect(() => getPublicSupabaseEnv()).toThrow(ConfigurationError);

    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_secret_should_not_be_public";
    expect(hasPublicSupabaseEnv()).toBe(false);
  });

  it("validates server-only admin configuration, distinct keys, and browser access guard", () => {
    expect(() => getAdminSupabaseEnv()).toThrow(ConfigurationError);

    const anonKey = createFakeJwt("anon");
    const serviceKey = createFakeJwt("service_role");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://valid.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = anonKey;
    process.env.SUPABASE_SERVICE_ROLE_KEY = anonKey;

    expect(() => getAdminSupabaseEnv()).toThrow(/must be distinct/);

    process.env.SUPABASE_SERVICE_ROLE_KEY = serviceKey;
    expect(getAdminSupabaseEnv()).toEqual({
      supabaseUrl: "https://valid.supabase.co",
      supabaseServiceRoleKey: serviceKey,
    });

    vi.stubGlobal("window", {});
    expect(() => getAdminSupabaseEnv()).toThrowError(
      expect.objectContaining({ code: ERROR_CODES.FORBIDDEN_CLIENT_USAGE }),
    );
  });

  it("inspects Phase 1 and future provider keys without exposing secrets", () => {
    const emptyResult = inspectEnvConfig();
    expect(emptyResult).toEqual({
      isValidForPhase1: false,
      missingRequired: [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
      ],
      invalidRequired: [],
      integrations: {
        deepgramConfigured: false,
        geminiConfigured: false,
      },
    });

    setValidPhase1Env();
    process.env.DEEPGRAM_API_KEY = "dg-secret";

    const validPhase1 = inspectEnvConfig();
    expect(validPhase1).toEqual({
      isValidForPhase1: true,
      missingRequired: [],
      invalidRequired: [],
      integrations: {
        deepgramConfigured: true,
        geminiConfigured: false,
      },
    });

    const serialized = JSON.stringify(validPhase1);
    expect(serialized).not.toContain("dg-secret");
    expect(serialized).not.toContain(process.env.SUPABASE_SERVICE_ROLE_KEY);
  });

  it("distinguishes missing vs invalid required variables in validatePhase1ServerEnv", () => {
    setValidPhase1Env();
    expect(validatePhase1ServerEnv()).toEqual({
      supabaseUrl: "https://example-project.supabase.co",
      supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-valid-url";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(() => validatePhase1ServerEnv()).toThrow(
      /missing: SUPABASE_SERVICE_ROLE_KEY; invalid: NEXT_PUBLIC_SUPABASE_URL/,
    );
  });

  it("rejects placeholder, whitespace, or short AI provider keys", () => {
    setValidPhase1Env();
    process.env.DEEPGRAM_API_KEY = "your-deepgram-api-key";
    process.env.GEMINI_API_KEY = "short";

    expect(() => getDeepgramEnv()).toThrow(ConfigurationError);
    expect(() => getGeminiEnv()).toThrow(ConfigurationError);

    const inspection = inspectEnvConfig();
    expect(inspection.integrations).toEqual({
      deepgramConfigured: false,
      geminiConfigured: false,
    });
  });
});

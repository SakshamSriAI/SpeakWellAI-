import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getClientSessionStatus,
  invalidateSessionStatusCache,
  isRegisteredAuthenticatedSession,
} from "@/components/auth/session-status-cache";
import type { SessionStatusData } from "@/types/api";

describe("session-status-cache & Start Practising routing", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    invalidateSessionStatusCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    invalidateSessionStatusCache();
    vi.restoreAllMocks();
  });

  it("classifies null and unauthenticated sessions as NOT registered", () => {
    expect(isRegisteredAuthenticatedSession(null)).toBe(false);

    const loggedOut: SessionStatusData = {
      authenticated: false,
      status: "unauthenticated",
      isGuest: false,
      canUpgrade: false,
      user: null,
    };
    expect(isRegisteredAuthenticatedSession(loggedOut)).toBe(false);
  });

  it("never classifies an active anonymous/guest session as a registered authenticated session", () => {
    const guestSession: SessionStatusData = {
      authenticated: true,
      status: "guest",
      isGuest: true,
      canUpgrade: true,
      user: {
        id: "guest-1",
        isAnonymous: true,
        email: null,
        authProvider: "anonymous",
        createdAt: "2026-11-29T12:00:00Z",
      },
    };
    expect(isRegisteredAuthenticatedSession(guestSession)).toBe(false);

    // Defensive check even if status/isGuest flags were inconsistent while isAnonymous is true
    const defensiveAnon: SessionStatusData = {
      ...guestSession,
      status: "authenticated",
      isGuest: false,
    };
    expect(isRegisteredAuthenticatedSession(defensiveAnon)).toBe(false);
  });

  it("classifies a registered non-anonymous authenticated user as registered", () => {
    const registeredSession: SessionStatusData = {
      authenticated: true,
      status: "authenticated",
      isGuest: false,
      canUpgrade: false,
      user: {
        id: "user-1",
        isAnonymous: false,
        email: "user@example.com",
        authProvider: "email",
        createdAt: "2026-11-29T12:00:00Z",
      },
    };
    expect(isRegisteredAuthenticatedSession(registeredSession)).toBe(true);
  });

  it("clears stale cached session status on invalidateSessionStatusCache()", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            authenticated: true,
            status: "authenticated",
            isGuest: false,
            canUpgrade: false,
            user: {
              id: "user-1",
              isAnonymous: false,
              email: "user@example.com",
              authProvider: "email",
              createdAt: "2026-11-29T12:00:00Z",
            },
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            authenticated: false,
            status: "unauthenticated",
            isGuest: false,
            canUpgrade: false,
            user: null,
          },
        }),
      });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const first = await getClientSessionStatus();
    expect(isRegisteredAuthenticatedSession(first)).toBe(true);

    // Cached second call does not re-fetch
    const second = await getClientSessionStatus();
    expect(isRegisteredAuthenticatedSession(second)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // After logout / invalidation, re-fetches and returns unauthenticated
    invalidateSessionStatusCache();
    const afterLogout = await getClientSessionStatus();
    expect(isRegisteredAuthenticatedSession(afterLogout)).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

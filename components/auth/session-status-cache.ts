import type { ApiResponse, SessionStatusData } from "@/types/api";

let cachedSession: SessionStatusData | null = null;
let cachedAtMs = 0;
let inflightPromise: Promise<SessionStatusData | null> | null = null;
const invalidationListeners = new Set<() => void>();

const CACHE_TTL_MS = 10_000;

export function subscribeSessionStatusInvalidation(
  listener: () => void,
): () => void {
  invalidationListeners.add(listener);
  return () => {
    invalidationListeners.delete(listener);
  };
}

export function invalidateSessionStatusCache(): void {
  cachedSession = null;
  cachedAtMs = 0;
  inflightPromise = null;
  for (const listener of invalidationListeners) {
    listener();
  }
}

export function isRegisteredAuthenticatedSession(
  session: SessionStatusData | null,
): boolean {
  return Boolean(
    session &&
      session.authenticated &&
      session.status === "authenticated" &&
      !session.isGuest &&
      session.user &&
      !session.user.isAnonymous,
  );
}

export async function getClientSessionStatus(): Promise<SessionStatusData | null> {
  const now = Date.now();
  if (cachedSession && now - cachedAtMs < CACHE_TTL_MS) {
    return cachedSession;
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = fetch("/api/session", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as ApiResponse<SessionStatusData>;
      if (json?.success) {
        cachedSession = json.data;
        cachedAtMs = Date.now();
        return json.data;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

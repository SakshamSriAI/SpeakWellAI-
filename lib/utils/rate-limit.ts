import "server-only";

import { AppError, ERROR_CODES } from "@/lib/utils/errors";

interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitPolicy {
  keyPrefix: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Process-local sliding-window rate limiter.
 * For multi-instance Vercel production deployments, complement this with
 * Vercel WAF rate-limiting rules or an Upstash Redis-backed store so limits
 * are enforced globally across serverless instances.
 */
const MAX_TRACKED_KEYS = 5000;
const buckets = new Map<string, RateLimitBucket>();

function pruneOldBuckets(now: number, windowMs: number): void {
  if (buckets.size < MAX_TRACKED_KEYS) {
    return;
  }

  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }

    if (buckets.size < MAX_TRACKED_KEYS / 2) {
      break;
    }
  }
}

/**
 * Extracts a normalized client identifier for best-effort per-instance rate limiting.
 * Should be paired with Vercel WAF / Supabase Auth rate limits in multi-instance production.
 */
export function getClientIdentifier(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 64);
  }

  return "unknown";
}

export function checkRateLimit(
  identifier: string,
  policy: RateLimitPolicy,
  now = Date.now(),
): RateLimitResult {
  pruneOldBuckets(now, policy.windowMs);

  const bucketKey = `${policy.keyPrefix}:${identifier}`;
  const existing = buckets.get(bucketKey);
  const recent = (existing?.timestamps ?? []).filter((ts) => now - ts < policy.windowMs);

  if (recent.length >= policy.limit) {
    const oldest = recent[0] ?? now;
    const retryAfterMs = Math.max(1000, policy.windowMs - (now - oldest));
    buckets.set(bucketKey, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  buckets.set(bucketKey, { timestamps: recent });

  return {
    allowed: true,
    remaining: Math.max(0, policy.limit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function enforceRateLimit(
  request: Request,
  policy: RateLimitPolicy,
): { headers: Record<string, string> } {
  const clientId = getClientIdentifier(request);
  const result = checkRateLimit(clientId, policy);

  if (!result.allowed) {
    throw new AppError(
      ERROR_CODES.RATE_LIMITED,
      "Too many requests. Please wait before trying again.",
      429,
      {
        internalDetails: {
          policy: policy.keyPrefix,
          retryAfterSeconds: result.retryAfterSeconds,
        },
      },
    );
  }

  return {
    headers: {
      "X-RateLimit-Limit": String(policy.limit),
      "X-RateLimit-Remaining": String(result.remaining),
    },
  };
}

export function resetRateLimiter(): void {
  buckets.clear();
}

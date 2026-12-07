export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  limit: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Fixed-window limiter held in module memory. Deliberately dependency-free:
 * it protects a portfolio deployment from casual abuse. For a multi-instance
 * production deployment swap the Map for Upstash Redis (same interface).
 */
const buckets = new Map<string, Bucket>();

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const LIMIT = envInt("AI_RATE_LIMIT_MAX", 5);
const WINDOW_MS = envInt("AI_RATE_LIMIT_WINDOW_MS", 10 * 60 * 1000);

export function checkRateLimit(key: string, now = Date.now()): RateLimitResult {
  // Opportunistic cleanup so the map cannot grow unbounded.
  if (buckets.size > 500) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: LIMIT - 1, retryAfterSeconds: 0, limit: LIMIT };
  }

  if (existing.count >= LIMIT) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      limit: LIMIT,
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: LIMIT - existing.count,
    retryAfterSeconds: 0,
    limit: LIMIT,
  };
}

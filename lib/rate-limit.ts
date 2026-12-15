/**
 * In-memory sliding-window rate limiter.
 *
 * On serverless each instance keeps its own counters, so this is a speed bump
 * against casual abuse rather than a hard guarantee — enough to stop someone
 * from burning paid upstream calls with a loop. Swap for a shared store if it
 * ever needs to be exact.
 */

const WINDOW_MS = 5 * 60 * 1000;
const MAX_HITS = 10;
const MAX_KEYS = 5000;

const buckets = new Map<string, number[]>();

export function rateLimit(key: string): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < WINDOW_MS);

  if (hits.length >= MAX_HITS) {
    buckets.set(key, hits);
    return {
      ok: false,
      retryAfterSec: Math.max(
        1,
        Math.ceil((hits[0] + WINDOW_MS - now) / 1000),
      ),
    };
  }

  hits.push(now);
  buckets.set(key, hits);

  // Bound memory on instances that see many distinct keys.
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= WINDOW_MS)) buckets.delete(k);
    }
  }

  return { ok: true, retryAfterSec: 0 };
}

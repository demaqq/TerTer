import type express from 'express';

type RateBucket = { count: number; resetAt: number };

/** Fixed-window, per-IP request limiter kept in memory (one server instance). */
export function createRateLimiter(windowMs: number, maxRequests: number, now: () => number = Date.now) {
  const buckets = new Map<string, RateBucket>();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const time = now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= time) {
      bucket = { count: 0, resetAt: time + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    if (bucket.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - time) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    }

    // Prevent unbounded growth in long-running processes.
    if (buckets.size > 10_000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= time) buckets.delete(bucketKey);
      }
    }

    next();
  };
}

/**
 * Routes that cost more than a calculation: each checkout can read up to 30 seller listings from
 * Firestore, consumes vouchers and fills the replay cache; the others sign data or check codes.
 * They get a tighter limit on top of the general /api one.
 */
export const COSTLY_API_PATHS = [
  '/api/marketplace/checkout',
  '/api/marketplace/listings/validate',
  '/api/vouchers/validate',
  '/api/kyc/submit',
  '/api/payouts/process',
  '/api/snapshots/sign',
];

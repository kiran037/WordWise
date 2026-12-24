import type { NextFunction, Request, Response } from "express";
import { ApiError } from "./errors.js";

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter per IP + bucket key.
 * For multi-instance production deployments, replace with Redis/Upstash.
 */
export function createRateLimiter(opts: {
  name: string;
  windowMs: number;
  maxRequests: number;
}) {
  const buckets = new Map<string, Bucket>();

  // Periodically prune expired entries to prevent unbounded memory growth
  const pruneInterval = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }, Math.max(opts.windowMs, 60_000));
  pruneInterval.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const identity = req.auth?.userId ?? req.ip ?? "unknown";
    const key = `${opts.name}:${identity}`;
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, opts.maxRequests - bucket.count);
    res.setHeader("X-RateLimit-Limit", String(opts.maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > opts.maxRequests) {
      return next(
        new ApiError(
          429,
          "RATE_LIMITED",
          `Too many requests for ${opts.name}. Please wait before trying again.`
        )
      );
    }
    return next();
  };
}

import { Request, Response, NextFunction } from 'express'

interface Bucket {
  count: number
  resetAt: number
}

/**
 * Minimal in-process fixed-window rate limiter.
 * Sufficient for a single-node deployment; a shared store would be required
 * behind a load balancer.
 */
export function rateLimit(options: { windowMs: number; max: number; keyPrefix?: string; message?: string }) {
  const { windowMs, max, keyPrefix = 'rl', message } = options
  const buckets = new Map<string, Bucket>()

  const sweeper = setInterval(() => {
    const now = Date.now()
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key)
    }
  }, Math.max(windowMs, 60_000))
  sweeper.unref?.()

  return (req: Request, res: Response, next: NextFunction) => {
    const identity = req.ip || req.socket?.remoteAddress || 'unknown'
    const key = `${keyPrefix}:${identity}`
    const now = Date.now()

    let bucket = buckets.get(key)
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs }
      buckets.set(key, bucket)
    }

    bucket.count += 1

    const remaining = Math.max(0, max - bucket.count)
    res.setHeader('X-RateLimit-Limit', String(max))
    res.setHeader('X-RateLimit-Remaining', String(remaining))
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)))

    if (bucket.count > max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSeconds))
      return res.status(429).json({
        success: false,
        error: message || 'Too many requests. Please wait a moment and try again.',
        code: 'RATE_LIMITED',
        retryAfterSeconds,
      })
    }

    next()
  }
}

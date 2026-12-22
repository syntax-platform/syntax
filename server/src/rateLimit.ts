// Lightweight security headers and sliding-window rate limiter for the production Railway server.
import type { MiddlewareHandler } from 'hono'

export interface RateLimitOptions {
  /** Maximum requests per client IP within `windowMs`. Set to 0 to disable. */
  max: number
  windowMs: number
}

export function securityHeaders(): MiddlewareHandler {
  return async (c, next) => {
    await next()
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    c.header('X-Frame-Options', 'DENY')
  }
}

function clientKey(header: (name: string) => string | undefined): string {
  // Railway's edge sets X-Real-IP. Anyone can write their own X-Forwarded-For.
  return header('x-real-ip')?.trim() || header('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

export function rateLimit({ max, windowMs }: RateLimitOptions): MiddlewareHandler {
  if (max <= 0 || windowMs <= 0) {
    return async (_c, next) => {
      await next()
    }
  }
  const buckets = new Map<string, number[]>()
  const MAX_BUCKETS = 10_000
  let lastSweep = Date.now()

  const sweep = (now: number, cutoff: number) => {
    lastSweep = now
    for (const [key, stamps] of buckets) {
      const fresh = stamps.filter(t => t > cutoff)
      if (fresh.length === 0) buckets.delete(key)
      else buckets.set(key, fresh)
    }
  }

  return async (c, next) => {
    if (c.req.path === '/health') {
      await next()
      return
    }
    const now = Date.now()
    const cutoff = now - windowMs
    if (now - lastSweep > windowMs || buckets.size >= MAX_BUCKETS) {
      sweep(now, cutoff)
    }

    const key = clientKey(name => c.req.header(name))
    const recent = (buckets.get(key) ?? []).filter(t => t > cutoff)
    if (!buckets.has(key) && buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value
      if (oldestKey !== undefined) buckets.delete(oldestKey)
    }
    if (recent.length >= max) {
      const oldest = recent[0] ?? now
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
      c.header('Retry-After', String(retryAfterSec))
      return c.json(
        {
          code: 'too_many',
          error: 'Too many requests in a short time. Wait a few seconds and try again.',
          retryAfterSec,
        },
        429,
      )
    }
    recent.push(now)
    buckets.set(key, recent)
    await next()
  }
}

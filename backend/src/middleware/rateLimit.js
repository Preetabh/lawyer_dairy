/**
 * Lightweight zero-dependency sliding-window rate limiter per IP.
 * Protects auth / OTP endpoints against brute force and abuse.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, message = 'Too many requests. Please try again later.' } = {}) {
  const hits = new Map();
  let lastPrune = 0;
  const pruneEvery = Math.min(windowMs, 5 * 60 * 1000);

  return function rateLimit(req, res, next) {
    const ip =
      (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const key = `${ip}:${req.baseUrl || ''}`;
    const now = Date.now();
    const cutoff = now - windowMs;

    // Lazy cleanup inside request handler (no global setInterval — Workers/serverless safe)
    if (now - lastPrune > pruneEvery || hits.size > 500) {
      lastPrune = now;
      for (const [k, timestamps] of hits.entries()) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length === 0) hits.delete(k);
        else hits.set(k, fresh);
      }
    }

    const existing = hits.get(key) || [];
    const recent = existing.filter((t) => t > cutoff);
    if (recent.length >= max) {
      const retrySec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({ message });
    }

    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

module.exports = { createRateLimiter };


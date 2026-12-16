const { rateLimit } = require("express-rate-limit");

/**
 * Lightweight Upstash Redis REST store for distributed serverless rate limiting.
 * Falls back automatically to express-rate-limit's MemoryStore when env vars are unset.
 */
const createUpstashStore = (windowMs) => {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return undefined;

  const execPipeline = async (commands) => {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
    });
    if (!res.ok) {
      throw new Error(`Upstash Redis error: ${res.status}`);
    }
    return res.json();
  };

  return {
    async increment(key) {
      const redisKey = `ratelimit:${key}`;
      const results = await execPipeline([
        ["INCR", redisKey],
        ["PTTL", redisKey],
      ]);
      const totalHits = Number(results[0]?.result || 1);
      let ttl = Number(results[1]?.result ?? -1);

      if (ttl < 0) {
        await execPipeline([["PEXPIRE", redisKey, windowMs]]);
        ttl = windowMs;
      }

      return {
        totalHits,
        resetTime: new Date(Date.now() + ttl),
      };
    },
    async decrement(key) {
      await execPipeline([["DECR", `ratelimit:${key}`]]);
    },
    async resetKey(key) {
      await execPipeline([["DEL", `ratelimit:${key}`]]);
    },
  };
};

const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const authRateLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  limit: 20, // 20 auth attempts per 15 min per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  passOnStoreError: true,
  store: createUpstashStore(AUTH_WINDOW_MS),
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again after 15 minutes.",
  },
});

module.exports = { authRateLimiter };

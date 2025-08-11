const fp = require('fastify-plugin');

async function mockRedisPlugin(fastify, options) {
  // Mock Redis for development/testing
  const mockCache = new Map();
  const mockRateLimits = new Map();

  // Mock Redis client
  const mockRedis = {
    async ping() {
      return 'PONG';
    },
    async get(key) {
      return mockCache.get(key) || null;
    },
    async set(key, value) {
      mockCache.set(key, value);
      return 'OK';
    },
    async setex(key, ttl, value) {
      mockCache.set(key, value);
      setTimeout(() => mockCache.delete(key), ttl * 1000);
      return 'OK';
    },
    async incr(key) {
      const current = parseInt(mockCache.get(key) || '0');
      const newValue = current + 1;
      mockCache.set(key, newValue.toString());
      return newValue;
    },
    async expire(key, ttl) {
      if (mockCache.has(key)) {
        setTimeout(() => mockCache.delete(key), ttl * 1000);
        return 1;
      }
      return 0;
    },
    async zremrangebyscore(key, min, max) {
      return 0;
    },
    async zcard(key) {
      return mockRateLimits.get(key)?.size || 0;
    },
    async zadd(key, score, member) {
      if (!mockRateLimits.has(key)) {
        mockRateLimits.set(key, new Set());
      }
      mockRateLimits.get(key).add(member);
      return 1;
    }
  };

  fastify.decorate('redis', mockRedis);

  // Add rate limiting utilities
  fastify.decorate('rateLimit', {
    // Token bucket algorithm implementation
    async checkRateLimit(key, limit, windowSeconds = 60) {
      const now = Math.floor(Date.now() / 1000);
      const window = Math.floor(now / windowSeconds);
      const redisKey = `rate_limit:${key}:${window}`;

      try {
        const current = await mockRedis.incr(redisKey);
        
        if (current === 1) {
          await mockRedis.expire(redisKey, windowSeconds);
        }

        return {
          allowed: current <= limit,
          current,
          limit,
          resetTime: (window + 1) * windowSeconds,
          remaining: Math.max(0, limit - current)
        };
      } catch (error) {
        fastify.log.error('Rate limit check failed:', error);
        return {
          allowed: true,
          current: 0,
          limit,
          resetTime: now + windowSeconds,
          remaining: limit
        };
      }
    },

    // Sliding window rate limiting
    async checkSlidingWindow(key, limit, windowSeconds = 60) {
      const now = Date.now();
      const windowStart = now - (windowSeconds * 1000);
      const redisKey = `sliding:${key}`;

      try {
        // Simulate sliding window with mock data
        const current = mockRateLimits.get(redisKey)?.size || 0;
        
        if (current >= limit) {
          return {
            allowed: false,
            current,
            limit,
            resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
            remaining: 0
          };
        }

        // Add current request
        if (!mockRateLimits.has(redisKey)) {
          mockRateLimits.set(redisKey, new Set());
        }
        mockRateLimits.get(redisKey).add(`${now}-${Math.random()}`);

        return {
          allowed: true,
          current: current + 1,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit - current - 1
        };
      } catch (error) {
        fastify.log.error('Sliding window rate limit check failed:', error);
        return {
          allowed: true,
          current: 0,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit
        };
      }
    },

    // Cache API key data
    async cacheApiKey(keyHash, keyData, ttl = 300) {
      try {
        await mockRedis.setex(`api_key:${keyHash}`, ttl, JSON.stringify(keyData));
      } catch (error) {
        fastify.log.error('Failed to cache API key:', error);
      }
    },

    async getCachedApiKey(keyHash) {
      try {
        const cached = await mockRedis.get(`api_key:${keyHash}`);
        return cached ? JSON.parse(cached) : null;
      } catch (error) {
        fastify.log.error('Failed to get cached API key:', error);
        return null;
      }
    }
  });

  fastify.log.info('Mock Redis plugin registered successfully');
}

module.exports = fp(mockRedisPlugin);
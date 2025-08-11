const fp = require('fastify-plugin');

async function redisPlugin(fastify, options) {
  await fastify.register(require('@fastify/redis'), {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    family: 4
  });

  // Add enhanced rate limiting utilities
  fastify.decorate('rateLimit', {
    // Token bucket algorithm implementation
    async checkRateLimit(key, limit, windowSeconds = 60) {
      const redis = fastify.redis;
      const now = Math.floor(Date.now() / 1000);
      const window = Math.floor(now / windowSeconds);
      const redisKey = `rate_limit:${key}:${window}`;

      try {
        const current = await redis.incr(redisKey);
        
        if (current === 1) {
          await redis.expire(redisKey, windowSeconds);
        }

        return {
          allowed: current <= limit,
          current,
          limit,
          resetTime: (window + 1) * windowSeconds,
          remaining: Math.max(0, limit - current),
          policy: 'fixed-window'
        };
      } catch (error) {
        fastify.log.error('Rate limit check failed:', error);
        // Fail open - allow request if Redis is down
        return {
          allowed: true,
          current: 0,
          limit,
          resetTime: now + windowSeconds,
          remaining: limit,
          policy: 'fixed-window'
        };
      }
    },

    // Enhanced sliding window rate limiting with analytics
    async checkSlidingWindow(key, limit, windowSeconds = 60) {
      const redis = fastify.redis;
      const now = Date.now();
      const windowStart = now - (windowSeconds * 1000);
      const redisKey = `sliding:${key}`;

      try {
        // Remove old entries
        await redis.zremrangebyscore(redisKey, 0, windowStart);
        
        // Count current requests
        const current = await redis.zcard(redisKey);
        
        if (current >= limit) {
          return {
            allowed: false,
            current,
            limit,
            resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
            remaining: 0,
            policy: 'sliding-window'
          };
        }

        // Add current request
        await redis.zadd(redisKey, now, `${now}-${Math.random()}`);
        await redis.expire(redisKey, windowSeconds);

        return {
          allowed: true,
          current: current + 1,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit - current - 1,
          policy: 'sliding-window'
        };
      } catch (error) {
        fastify.log.error('Sliding window rate limit check failed:', error);
        return {
          allowed: true,
          current: 0,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit,
          policy: 'sliding-window'
        };
      }
    },

    // Advanced sliding window with context and analytics
    async checkAdvancedSlidingWindow(key, limit, windowSeconds = 60, context = {}) {
      const redis = fastify.redis;
      const now = Date.now();
      const windowStart = now - (windowSeconds * 1000);
      const redisKey = `sliding:${key}`;
      const analyticsKey = `analytics:${key}`;

      try {
        // Remove old entries
        await redis.zremrangebyscore(redisKey, 0, windowStart);
        
        // Count current requests
        const current = await redis.zcard(redisKey);
        
        // Store analytics data
        if (context.keyId || context.tenantId) {
          const analyticsData = {
            timestamp: now,
            current,
            limit,
            ...context
          };
          await redis.lpush(analyticsKey, JSON.stringify(analyticsData));
          await redis.ltrim(analyticsKey, 0, 999); // Keep last 1000 entries
          await redis.expire(analyticsKey, 86400); // 24 hours
        }
        
        if (current >= limit) {
          return {
            allowed: false,
            current,
            limit,
            resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
            remaining: 0,
            policy: 'sliding-window-advanced'
          };
        }

        // Add current request with metadata
        const requestId = `${now}-${Math.random()}`;
        await redis.zadd(redisKey, now, requestId);
        await redis.expire(redisKey, windowSeconds);

        return {
          allowed: true,
          current: current + 1,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit - current - 1,
          policy: 'sliding-window-advanced'
        };
      } catch (error) {
        fastify.log.error('Advanced sliding window rate limit check failed:', error);
        return {
          allowed: true,
          current: 0,
          limit,
          resetTime: Math.floor((now + windowSeconds * 1000) / 1000),
          remaining: limit,
          policy: 'sliding-window-advanced'
        };
      }
    },

    // Get dynamic rate limit based on roles and API tiers
    async getDynamicRateLimit(keyId, baseLimit, roles = [], environment = 'production') {
      try {
        // Role-based multipliers
        const roleMultipliers = {
          'super_admin': 10,
          'admin': 5,
          'developer': 2,
          'user': 1,
          'api_user': 1
        };

        // Environment multipliers
        const envMultipliers = {
          'production': 1,
          'staging': 0.5,
          'development': 0.2
        };

        // Calculate multiplier based on highest role
        let maxMultiplier = 1;
        for (const role of roles) {
          const multiplier = roleMultipliers[role] || 1;
          maxMultiplier = Math.max(maxMultiplier, multiplier);
        }

        const envMultiplier = envMultipliers[environment] || 1;
        const dynamicLimit = Math.floor(baseLimit * maxMultiplier * envMultiplier);

        return Math.max(dynamicLimit, 1); // Ensure at least 1 request per window
      } catch (error) {
        fastify.log.error('Failed to calculate dynamic rate limit:', error);
        return baseLimit;
      }
    },

    // Get endpoint-specific rate limit
    async getEndpointRateLimit(endpoint, method, tenantId) {
      const redis = fastify.redis;
      const cacheKey = `endpoint_limits:${tenantId}`;
      
      try {
        // Check cache first
        const cached = await redis.hget(cacheKey, `${method}:${endpoint}`);
        if (cached) {
          return parseInt(cached, 10);
        }

        // Query database for endpoint-specific limits
        const result = await fastify.db.query(`
          SELECT rate_limit 
          FROM routes 
          WHERE tenant_id = $1 AND path = $2 AND method = $3 AND is_active = true
        `, [tenantId, endpoint, method]);

        const limit = result.rows[0]?.rate_limit;
        
        // Cache the result
        if (limit) {
          await redis.hset(cacheKey, `${method}:${endpoint}`, limit);
          await redis.expire(cacheKey, 300); // 5 minutes
        }

        return limit;
      } catch (error) {
        fastify.log.error('Failed to get endpoint rate limit:', error);
        return null;
      }
    },

    // Check tenant quotas (daily/monthly limits)
    async checkTenantQuota(tenantId) {
      const redis = fastify.redis;
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      
      try {
        // Get tenant quota configuration
        const tenantConfig = await fastify.db.query(`
          SELECT 
            plan,
            settings->>'daily_quota' as daily_quota,
            settings->>'monthly_quota' as monthly_quota
          FROM tenants 
          WHERE id = $1
        `, [tenantId]);

        if (!tenantConfig.rows[0]) {
          return { allowed: true, remaining: Infinity };
        }

        const { plan, daily_quota, monthly_quota } = tenantConfig.rows[0];
        
        // Default quotas by plan
        const planQuotas = {
          'free': { daily: 1000, monthly: 10000 },
          'pro': { daily: 10000, monthly: 100000 },
          'enterprise': { daily: 100000, monthly: 1000000 }
        };

        const quotas = planQuotas[plan] || planQuotas.free;
        const dailyLimit = daily_quota ? parseInt(daily_quota, 10) : quotas.daily;
        const monthlyLimit = monthly_quota ? parseInt(monthly_quota, 10) : quotas.monthly;

        // Check daily quota
        const dailyKey = `quota:daily:${tenantId}:${today}`;
        const dailyUsage = await redis.get(dailyKey) || 0;
        
        if (parseInt(dailyUsage, 10) >= dailyLimit) {
          const tomorrow = new Date(now);
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(0, 0, 0, 0);
          
          return {
            allowed: false,
            quotaType: 'daily',
            limit: dailyLimit,
            used: parseInt(dailyUsage, 10),
            remaining: 0,
            resetTime: Math.floor(tomorrow.getTime() / 1000)
          };
        }

        // Check monthly quota
        const monthlyKey = `quota:monthly:${tenantId}:${thisMonth}`;
        const monthlyUsage = await redis.get(monthlyKey) || 0;
        
        if (parseInt(monthlyUsage, 10) >= monthlyLimit) {
          const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
          
          return {
            allowed: false,
            quotaType: 'monthly',
            limit: monthlyLimit,
            used: parseInt(monthlyUsage, 10),
            remaining: 0,
            resetTime: Math.floor(nextMonth.getTime() / 1000)
          };
        }

        // Increment usage counters
        await redis.incr(dailyKey);
        await redis.expire(dailyKey, 86400); // 24 hours
        await redis.incr(monthlyKey);
        await redis.expire(monthlyKey, 2678400); // 31 days

        return {
          allowed: true,
          remaining: Math.min(
            dailyLimit - parseInt(dailyUsage, 10) - 1,
            monthlyLimit - parseInt(monthlyUsage, 10) - 1
          )
        };
      } catch (error) {
        fastify.log.error('Failed to check tenant quota:', error);
        return { allowed: true, remaining: Infinity };
      }
    },

    // Get adaptive IP limit based on behavior patterns
    async getAdaptiveIPLimit(ip) {
      const redis = fastify.redis;
      const behaviorKey = `ip_behavior:${ip}`;
      
      try {
        // Get IP behavior data
        const behaviorData = await redis.get(behaviorKey);
        const behavior = behaviorData ? JSON.parse(behaviorData) : {
          successRate: 1.0,
          avgResponseTime: 100,
          suspiciousActivity: false
        };

        // Base limit for IPs
        let baseLimit = 100;

        // Adjust based on success rate
        if (behavior.successRate > 0.95) {
          baseLimit *= 1.5; // Good behavior, increase limit
        } else if (behavior.successRate < 0.5) {
          baseLimit *= 0.3; // Poor behavior, decrease limit
        }

        // Adjust based on suspicious activity
        if (behavior.suspiciousActivity) {
          baseLimit *= 0.1; // Heavily restrict suspicious IPs
        }

        return Math.max(Math.floor(baseLimit), 10); // Minimum 10 requests
      } catch (error) {
        fastify.log.error('Failed to get adaptive IP limit:', error);
        return 100; // Default limit
      }
    },

    // Record rate limit events for analytics
    async recordRateLimitEvent(keyId, tenantId, eventData) {
      const redis = fastify.redis;
      const now = Date.now();
      const analyticsKey = `rate_limit_events:${tenantId}`;
      
      try {
        const event = {
          timestamp: now,
          keyId,
          tenantId,
          ...eventData
        };

        await redis.lpush(analyticsKey, JSON.stringify(event));
        await redis.ltrim(analyticsKey, 0, 9999); // Keep last 10k events
        await redis.expire(analyticsKey, 604800); // 7 days
      } catch (error) {
        fastify.log.error('Failed to record rate limit event:', error);
      }
    },

    // Get rate limit analytics
    async getRateLimitAnalytics(tenantId, timeRange = '24h') {
      const redis = fastify.redis;
      const analyticsKey = `rate_limit_events:${tenantId}`;
      
      try {
        const events = await redis.lrange(analyticsKey, 0, -1);
        const now = Date.now();
        const timeRangeMs = {
          '1h': 3600000,
          '24h': 86400000,
          '7d': 604800000,
          '30d': 2592000000
        }[timeRange] || 86400000;

        const filteredEvents = events
          .map(event => JSON.parse(event))
          .filter(event => now - event.timestamp <= timeRangeMs);

        const analytics = {
          totalEvents: filteredEvents.length,
          exceededEvents: filteredEvents.filter(e => e.exceeded).length,
          topEndpoints: {},
          hourlyDistribution: {}
        };

        // Calculate top endpoints by rate limit hits
        filteredEvents.forEach(event => {
          const endpoint = `${event.method} ${event.endpoint}`;
          analytics.topEndpoints[endpoint] = (analytics.topEndpoints[endpoint] || 0) + 1;
          
          const hour = new Date(event.timestamp).getHours();
          analytics.hourlyDistribution[hour] = (analytics.hourlyDistribution[hour] || 0) + 1;
        });

        return analytics;
      } catch (error) {
        fastify.log.error('Failed to get rate limit analytics:', error);
        return {
          totalEvents: 0,
          exceededEvents: 0,
          topEndpoints: {},
          hourlyDistribution: {}
        };
      }
    },

    // Cache API key data
    async cacheApiKey(keyHash, keyData, ttl = 300) {
      const redis = fastify.redis;
      const cacheKey = `api_key:${keyHash}`;
      
      try {
        await redis.setex(cacheKey, ttl, JSON.stringify(keyData));
      } catch (error) {
        fastify.log.error('Failed to cache API key:', error);
      }
    },

    async getCachedApiKey(keyHash) {
      const redis = fastify.redis;
      const cacheKey = `api_key:${keyHash}`;
      
      try {
        const cached = await redis.get(cacheKey);
        return cached ? JSON.parse(cached) : null;
      } catch (error) {
        fastify.log.error('Failed to get cached API key:', error);
        return null;
      }
    }
  });

  fastify.log.info('Redis plugin registered successfully');
}

module.exports = fp(redisPlugin);
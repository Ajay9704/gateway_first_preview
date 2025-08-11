const fastify = require('fastify');
const fp = require('fastify-plugin');

// Mock database plugin
async function mockDatabase(fastify, options) {
  const mockData = {
    apiKeys: new Map(),
    tenants: new Map([[1, { id: 1, name: 'Test Tenant', rate_limit_per_minute: 1000 }]]),
    quotaPolicies: new Map(),
    endpointLimits: new Map(),
    rateLimitEvents: []
  };

  fastify.decorate('db', {
    query: async (query, params) => {
      // Mock database responses
      if (query.includes('SELECT NOW()')) {
        return { rows: [{ now: new Date() }] };
      }
      if (query.includes('COUNT(*)')) {
        return { rows: [{ count: '10' }] };
      }
      if (query.includes('INSERT INTO subscription_plans')) {
        return { rows: [{ id: 1 }] };
      }
      if (query.includes('SELECT id FROM subscription_plans')) {
        return { rows: [{ id: 1 }] };
      }
      if (query.includes('INSERT INTO subscriptions')) {
        return { rows: [{ id: 1 }] };
      }
      if (query.includes('INSERT INTO usage_billing')) {
        return { rows: [{ id: 1 }] };
      }
      if (query.includes('INSERT INTO usage_aggregations')) {
        return { rows: [{ id: 1 }] };
      }
      if (query.includes('SELECT * FROM subscriptions')) {
        return { rows: [{ id: 1, plan_name: 'test_plan', price_cents: 1000, requests_included: 10000, overage_price_cents: 1 }] };
      }
      if (query.includes('SELECT SUM(total_requests)')) {
        return { rows: [{ total_requests: 5000, billable_requests: 5000 }] };
      }
      if (query.includes('INSERT INTO api_keys')) {
        const id = Date.now();
        mockData.apiKeys.set(id, {
          id,
          key_hash: params[0],
          name: params[1],
          user_id: params[2],
          tenant_id: params[3],
          rate_limit: params[4],
          roles: params[5] ? JSON.parse(params[5]) : ['user'],
          is_active: params[6] !== false
        });
        return { rows: [{ id }] };
      }
      if (query.includes('INSERT INTO quota_policies')) {
        const id = Date.now();
        mockData.quotaPolicies.set(id, {
          id,
          tenant_id: params[0],
          name: params[1],
          quota_type: params[2],
          period_type: params[3],
          quota_limit: params[4],
          scope: params[5]
        });
        return { rows: [{ id }] };
      }
      if (query.includes('INSERT INTO endpoint_rate_limits')) {
        const id = Date.now();
        mockData.endpointLimits.set(id, {
          id,
          tenant_id: params[0],
          endpoint_pattern: params[1],
          method: params[2],
          rate_limit: params[3],
          is_active: params[4] !== false
        });
        return { rows: [{ id }] };
      }
      if (query.includes('UPDATE tenants SET rate_limit_per_minute')) {
        const tenant = mockData.tenants.get(params[1]);
        if (tenant) {
          tenant.rate_limit_per_minute = params[0];
        }
        return { rowCount: 1 };
      }
      if (query.includes('SELECT * FROM rate_limit_events')) {
        return { rows: mockData.rateLimitEvents };
      }
      return { rows: [] };
    },
    pool: {
      query: async (query, params) => {
        return fastify.db.query(query, params);
      }
    },
    createUser: async (userData) => ({ id: Date.now(), ...userData }),
    getUserById: async () => ({ id: 1 }),
    createTenant: async (tenantData) => {
      const id = Date.now();
      const tenant = { id, ...tenantData };
      mockData.tenants.set(id, tenant);
      return tenant;
    },
    createApiKey: async (apiKeyData) => {
      const id = Date.now();
      const apiKey = { id, ...apiKeyData };
      mockData.apiKeys.set(id, apiKey);
      return apiKey;
    },
    getApiKeyByHash: async () => null,
    logRequest: async () => {},
    getRateLimitData: async () => 0,
    getUsageStats: async () => [],
    getTenantConfig: async (tenantId) => mockData.tenants.get(tenantId),
    recordRateLimitEvent: async (eventData) => {
      mockData.rateLimitEvents.push({
        id: Date.now(),
        ...eventData,
        created_at: new Date()
      });
      return { id: Date.now() };
    },
    getEndpointRateLimit: async (endpoint, method, tenantId) => {
      for (const limit of mockData.endpointLimits.values()) {
        if (limit.tenant_id === tenantId && 
            limit.endpoint_pattern === endpoint && 
            limit.method === method && 
            limit.is_active) {
          return limit;
        }
      }
      return null;
    },
    incrementQuotaUsage: async () => {}
  });
}

// Mock Redis plugin
async function mockRedis(fastify, options) {
  const mockStorage = new Map();
  const mockRateLimits = new Map();

  fastify.decorate('redis', {
    ping: async () => 'PONG',
    get: async (key) => mockStorage.get(key) || null,
    set: async (key, value) => { mockStorage.set(key, value); return 'OK'; },
    setex: async (key, ttl, value) => { mockStorage.set(key, value); return 'OK'; },
    incr: async (key) => {
      const current = parseInt(mockStorage.get(key) || '0', 10) + 1;
      mockStorage.set(key, current.toString());
      return current;
    },
    expire: async () => 1,
    zremrangebyscore: async (key, min, max) => {
      const set = mockRateLimits.get(key) || new Set();
      // Simple mock - remove old entries
      mockRateLimits.set(key, set);
      return 1;
    },
    zcard: async (key) => {
      const set = mockRateLimits.get(key) || new Set();
      return set.size;
    },
    zadd: async (key, score, member) => {
      const set = mockRateLimits.get(key) || new Set();
      set.add(member);
      mockRateLimits.set(key, set);
      return 1;
    },
    hget: async (key, field) => mockStorage.get(`${key}:${field}`) || null,
    hset: async (key, field, value) => { mockStorage.set(`${key}:${field}`, value); return 1; },
    lpush: async (key, value) => { 
      const list = JSON.parse(mockStorage.get(key) || '[]');
      list.unshift(value);
      mockStorage.set(key, JSON.stringify(list));
      return list.length;
    },
    ltrim: async () => 1,
    lrange: async (key, start, stop) => {
      const list = JSON.parse(mockStorage.get(key) || '[]');
      return list.slice(start, stop === -1 ? undefined : stop + 1);
    }
  });

  fastify.decorate('rateLimit', {
    checkRateLimit: async (key, limit) => {
      const current = parseInt(mockStorage.get(key) || '0', 10) + 1;
      mockStorage.set(key, current.toString());
      return {
        allowed: current <= limit,
        current,
        limit,
        resetTime: Math.floor(Date.now() / 1000) + 60,
        remaining: Math.max(0, limit - current),
        policy: 'fixed-window'
      };
    },
    checkSlidingWindow: async (key, limit) => {
      const set = mockRateLimits.get(key) || new Set();
      const current = set.size;
      
      // Always add the request first, then check if it exceeds limit
      set.add(`${Date.now()}-${Math.random()}`);
      mockRateLimits.set(key, set);
      const newCurrent = set.size;
      
      if (newCurrent > limit) {
        return {
          allowed: false,
          current: newCurrent,
          limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: 0,
          policy: 'sliding-window'
        };
      }
      
      return {
        allowed: true,
        current: newCurrent,
        limit,
        resetTime: Math.floor(Date.now() / 1000) + 60,
        remaining: limit - newCurrent,
        policy: 'sliding-window'
      };
    },
    checkAdvancedSlidingWindow: async (key, limit, windowSeconds, context) => {
      const result = await fastify.rateLimit.checkSlidingWindow(key, limit);
      return {
        ...result,
        policy: 'sliding-window-advanced'
      };
    },
    getDynamicRateLimit: async (keyId, baseLimit, roles, environment) => {
      const roleMultipliers = {
        'super_admin': 10,
        'admin': 5,
        'developer': 2,
        'user': 1,
        'api_user': 1
      };
      
      const envMultipliers = {
        'production': 1,
        'staging': 0.5,
        'development': 0.2
      };
      
      let maxMultiplier = 1;
      for (const role of roles) {
        const multiplier = roleMultipliers[role] || 1;
        maxMultiplier = Math.max(maxMultiplier, multiplier);
      }
      
      const envMultiplier = envMultipliers[environment] || 1;
      return Math.floor(baseLimit * maxMultiplier * envMultiplier);
    },
    getEndpointRateLimit: async (endpoint, method, tenantId) => {
      return await fastify.db.getEndpointRateLimit(endpoint, method, tenantId);
    },
    checkTenantQuota: async (tenantId) => {
      return {
        allowed: true,
        remaining: 1000
      };
    },
    getAdaptiveIPLimit: async (ip) => {
      const behaviorData = mockStorage.get(`ip_behavior:${ip}`);
      if (behaviorData) {
        const behavior = JSON.parse(behaviorData);
        if (behavior.suspiciousActivity) {
          return 10; // Heavily restricted
        }
      }
      return 100; // Default limit
    },
    recordRateLimitEvent: async (keyId, tenantId, eventData) => {
      const event = {
        timestamp: Date.now(),
        keyId,
        tenantId,
        ...eventData
      };
      
      const analyticsKey = `rate_limit_events:${tenantId}`;
      const events = JSON.parse(mockStorage.get(analyticsKey) || '[]');
      events.unshift(JSON.stringify(event));
      mockStorage.set(analyticsKey, JSON.stringify(events.slice(0, 1000)));
    },
    getRateLimitAnalytics: async (tenantId, timeRange) => {
      const analyticsKey = `rate_limit_events:${tenantId}`;
      const events = JSON.parse(mockStorage.get(analyticsKey) || '[]')
        .map(e => JSON.parse(e));
      
      return {
        totalEvents: events.length,
        exceededEvents: events.filter(e => e.exceeded).length,
        topEndpoints: events.reduce((acc, e) => {
          const endpoint = `${e.method} ${e.endpoint}`;
          acc[endpoint] = (acc[endpoint] || 0) + 1;
          return acc;
        }, {}),
        hourlyDistribution: {}
      };
    },
    cacheApiKey: async () => {},
    getCachedApiKey: async () => null
  });
}

// Enhanced mock auth plugin
async function mockAuth(fastify, options) {
  // Register the actual auth plugin for testing
  await fastify.register(require('../src/plugins/auth'));
  
  // Add authorize function if not already present
  if (!fastify.hasDecorator('authorize')) {
    fastify.decorate('authorize', function(roles) {
      return async function(request, reply) {
        // Mock authorization - always allow for testing
        if (!request.user) {
          throw new Error('User not authenticated');
        }
        // In real implementation, check if user has required roles
        return;
      };
    });
  }
}

// Mock rate limit plugin
async function mockRateLimit(fastify, options) {
  fastify.decorate('rateLimitCheck', async function(request, reply) {
    // Default mock - can be overridden in tests
  });

  fastify.decorate('tenantRateLimit', async function(request, reply) {
    // Default mock - can be overridden in tests
  });

  fastify.decorate('ipRateLimit', async function(request, reply) {
    // Default mock - can be overridden in tests
  });
}

// Mock metrics plugin
async function mockMetrics(fastify, options) {
  fastify.decorate('metrics', {
    register: {
      metrics: () => '# Mock metrics\ntest_metric 1\n'
    },
    recordRequest: () => {},
    recordRateLimitHit: () => {},
    recordAuthFailure: () => {},
    updateActiveApiKeys: async () => {}
  });
}

// Mock webhooks plugin
async function mockWebhooks(fastify, options) {
  fastify.decorate('webhooks', {
    trigger: async () => {},
    send: async () => {},
    generateSignature: () => 'test_signature',
    verifySignature: () => true
  });
}

// Mock monetization plugin
async function mockMonetization(fastify, options) {
  fastify.decorate('monetization', {
    trackUsage: async () => {},
    checkUsageLimits: async () => {},
    getPlanLimits: () => ({ requests_per_month: 10000, rate_limit: 100, price_cents: 0 }),
    calculateBill: async () => ({
      tenant_id: 1,
      plan: 'free',
      usage: { total_requests: 100 },
      costs: { total_cost_cents: 0 }
    })
  });
}

// Mock validation plugin
async function mockValidation(fastify, options) {
  fastify.decorate('validation', {
    registerSchema: () => {},
    validateRequest: () => ({ valid: true }),
    validateResponse: () => ({ valid: true }),
    loadOpenAPISchemas: () => {}
  });

  fastify.decorate('validateRequestBody', async function(request, reply) {
    // Default mock - can be overridden in tests
  });
}

// Mock OpenAPI plugin
async function mockOpenAPI(fastify, options) {
  // Register the actual OpenAPI plugin for testing
  await fastify.register(require('../src/plugins/openapi'));
}

async function build() {
  const app = fastify({ logger: false });

  // Register CORS
  await app.register(require('@fastify/cors'), { origin: true });

  // Register mock plugins
  await app.register(fp(mockDatabase));
  await app.register(fp(mockRedis));
  await app.register(fp(mockAuth));
  await app.register(fp(mockRateLimit));
  await app.register(fp(mockMetrics));
  await app.register(fp(mockWebhooks));
  await app.register(fp(mockMonetization));
  await app.register(fp(mockValidation));
  await app.register(fp(mockOpenAPI));

  // Register security plugins for testing
  try {
    await app.register(require('../src/plugins/security'));
    await app.register(require('../src/plugins/auditLog'));
    await app.register(require('../src/plugins/gdpr'));
  } catch (error) {
    console.log('Security plugins not available for testing:', error.message);
  }

  // Register analytics and alerting plugins for testing
  try {
    await app.register(require('../src/plugins/analytics'));
    await app.register(require('../src/plugins/alerting'));
  } catch (error) {
    // Plugins might not be available in all test scenarios
    console.log('Analytics/Alerting plugins not available for testing:', error.message);
  }

  // Register Swagger
  await app.register(require('@fastify/swagger'), {
    swagger: {
      info: { title: 'Test API', version: '1.0.0' }
    }
  });

  // Register test routes
  app.get('/test-auth', { preHandler: [app.authenticate] }, async (request, reply) => {
    return {
      authenticated: true,
      authMethod: request.authMethod,
      user: request.user
    };
  });

  app.get('/admin-only', { preHandler: [app.requireRole('admin')] }, async (request, reply) => {
    return { message: 'Admin access granted' };
  });

  app.get('/write-access', { preHandler: [app.requirePermission('write')] }, async (request, reply) => {
    return { message: 'Write access granted' };
  });

  // Try to register routes if they exist
  try {
    await app.register(require('../src/routes/public'));
    await app.register(require('../src/routes/protected'));
    await app.register(require('../src/routes/admin'));
    await app.register(require('../src/routes/openapi'));
    await app.register(require('../src/routes/analytics'));
  } catch (error) {
    // Routes don't exist yet, that's okay for testing
  }

  // Clean up after test - Jest will handle this in afterEach/afterAll hooks

  return app;
}

module.exports = { build };
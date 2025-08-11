const { build } = require('../helper.js');
const crypto = require('crypto');

describe('API Endpoints Integration Tests', () => {
  let app;

  beforeAll(async () => {
    app = await build();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Authentication Endpoints', () => {
    it('should authenticate with valid API key', async () => {
      // Create a test API key
      const testKey = 'gw_test_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      
      // Mock database response for API key lookup
      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            expires_at: null,
            ip_whitelist: null,
            permissions: ['read', 'write'],
            roles: ['user'],
            email: 'test@example.com',
            user_name: 'Test User'
          };
        }
        return null;
      };

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': testKey
        }
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.authenticated).toBe(true);
      expect(payload.authMethod).toBe('api_key');
      expect(payload.user.id).toBe(1);
    });

    it('should reject invalid API key', async () => {
      app.db.getApiKeyByHash = async () => null;

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': 'invalid-key'
        }
      });

      expect(response.statusCode).toBe(401);
      const payload = JSON.parse(response.payload);
      expect(payload.error).toBe('Unauthorized');
    });

    it('should authenticate with JWT token', async () => {
      const jwt = await import('jsonwebtoken');
      const secret = process.env.JWT_SECRET || 'test-secret';
      
      const token = jwt.sign(
        { 
          userId: 1, 
          tenantId: 1,
          roles: ['user'],
          permissions: ['read']
        },
        secret,
        { expiresIn: '1h' }
      );

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Bearer ${token}`
        }
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.authenticated).toBe(true);
      expect(payload.authMethod).toBe('jwt');
    });

    it('should reject expired JWT token', async () => {
      const jwt = await import('jsonwebtoken');
      const secret = process.env.JWT_SECRET || 'test-secret';
      
      const expiredToken = jwt.sign(
        { userId: 1, roles: ['user'] },
        secret,
        { expiresIn: '-1h' }
      );

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Bearer ${expiredToken}`
        }
      });

      expect(response.statusCode).toBe(401);
    });
  });

  describe('Rate Limiting Endpoints', () => {
    it('should enforce API key rate limits', async () => {
      const testKey = 'gw_rate_test_' + crypto.randomBytes(8).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      
      // Mock API key with low rate limit
      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 2, // Very low limit for testing
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      // Mock rate limiter to actually enforce limits
      let requestCount = 0;
      app.rateLimit.checkRateLimit = async (key, limit) => {
        requestCount++;
        return {
          allowed: requestCount <= limit,
          current: requestCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - requestCount)
        };
      };

      // First request should succeed
      const response1 = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });
      expect(response1.statusCode).toBe(200);
      expect(response1.headers['x-ratelimit-remaining']).toBe('1');

      // Second request should succeed
      const response2 = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });
      expect(response2.statusCode).toBe(200);
      expect(response2.headers['x-ratelimit-remaining']).toBe('0');

      // Third request should be rate limited
      const response3 = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });
      expect(response3.statusCode).toBe(429);
      expect(response3.headers['retry-after']).toBeDefined();
    });

    it('should handle tenant-level rate limiting', async () => {
      const testKey = 'gw_tenant_test_' + crypto.randomBytes(8).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        tenant_id: 1,
        is_active: true,
        rate_limit: 1000, // High individual limit
        permissions: ['read'],
        roles: ['user']
      });

      // Mock tenant rate limit check
      let tenantRequests = 0;
      app.rateLimit.checkTenantQuota = async (tenantId) => {
        tenantRequests++;
        const limit = 2; // Low tenant limit
        return {
          allowed: tenantRequests <= limit,
          remaining: Math.max(0, limit - tenantRequests)
        };
      };

      // First two requests should succeed
      for (let i = 0; i < 2; i++) {
        const response = await app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        });
        expect(response.statusCode).toBe(200);
      }

      // Third request should be blocked by tenant limit
      const response3 = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });
      expect(response3.statusCode).toBe(429);
    });
  });

  describe('Admin API Endpoints', () => {
    beforeEach(() => {
      // Mock admin authentication
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        tenant_id: 1,
        is_active: true,
        permissions: ['admin'],
        roles: ['admin']
      });
    });

    it('should create API key via admin endpoint', async () => {
      const newKeyData = {
        name: 'Test API Key',
        user_id: 1,
        tenant_id: 1,
        rate_limit: 1000,
        permissions: ['read', 'write']
      };

      // Mock database insertion
      app.db.createApiKey = async (data) => ({
        id: 123,
        key: 'gw_new_' + crypto.randomBytes(16).toString('hex'),
        ...data
      });

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/keys',
        headers: {
          'x-api-key': 'admin-key',
          'content-type': 'application/json'
        },
        payload: JSON.stringify(newKeyData)
      });

      expect(response.statusCode).toBe(201);
      const payload = JSON.parse(response.payload);
      expect(payload.id).toBe(123);
      expect(payload.name).toBe('Test API Key');
      expect(payload.key).toMatch(/^gw_new_/);
    });

    it('should list API keys with pagination', async () => {
      const mockKeys = Array.from({ length: 25 }, (_, i) => ({
        id: i + 1,
        name: `Test Key ${i + 1}`,
        created_at: new Date().toISOString(),
        is_active: true
      }));

      app.db.query = async (query, params) => {
        if (query.includes('SELECT * FROM api_keys')) {
          const limit = params[0] || 10;
          const offset = params[1] || 0;
          return {
            rows: mockKeys.slice(offset, offset + limit)
          };
        }
        if (query.includes('COUNT(*)')) {
          return { rows: [{ count: mockKeys.length.toString() }] };
        }
        return { rows: [] };
      };

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/keys?limit=10&offset=0',
        headers: { 'x-api-key': 'admin-key' }
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.keys).toHaveLength(10);
      expect(payload.total).toBe(25);
      expect(payload.pagination.hasMore).toBe(true);
    });

    it('should revoke API key', async () => {
      const keyId = 123;
      let keyRevoked = false;

      app.db.query = async (query, params) => {
        if (query.includes('UPDATE api_keys SET is_active = false')) {
          keyRevoked = true;
          return { rowCount: 1 };
        }
        return { rows: [] };
      };

      const response = await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/keys/${keyId}`,
        headers: { 'x-api-key': 'admin-key' }
      });

      expect(response.statusCode).toBe(200);
      expect(keyRevoked).toBe(true);
    });
  });

  describe('Analytics Endpoints', () => {
    beforeEach(() => {
      // Mock authenticated user
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        tenant_id: 1,
        is_active: true,
        permissions: ['read'],
        roles: ['user']
      });
    });

    it('should return usage analytics', async () => {
      const mockAnalytics = {
        totalRequests: 1000,
        totalErrors: 50,
        avgResponseTime: 150,
        requestsByHour: Array.from({ length: 24 }, (_, i) => ({
          hour: i,
          requests: Math.floor(Math.random() * 100)
        }))
      };

      app.db.query = async (query) => {
        if (query.includes('request_logs')) {
          return { rows: [mockAnalytics] };
        }
        return { rows: [] };
      };

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/usage?period=24h',
        headers: { 'x-api-key': 'test-key' }
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.totalRequests).toBe(1000);
      expect(payload.requestsByHour).toHaveLength(24);
    });

    it('should return real-time metrics', async () => {
      // Mock real-time metrics
      app.analytics = {
        getRealtimeMetrics: (tenantId, apiKeyId) => ({
          tenant_id: tenantId,
          api_key_id: apiKeyId,
          current_minute: {
            requests: 15,
            errors: 1,
            avg_response_time: 120
          },
          last_5_minutes: {
            requests: 75,
            errors: 3,
            avg_response_time: 135
          }
        })
      };

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/analytics/realtime',
        headers: { 'x-api-key': 'test-key' }
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.current_minute.requests).toBe(15);
      expect(payload.last_5_minutes.requests).toBe(75);
    });
  });

  describe('OpenAPI Integration Endpoints', () => {
    it('should validate request against OpenAPI schema', async () => {
      // Mock OpenAPI schema validation
      app.validation = {
        validateRequest: (request, schema) => {
          if (request.body && typeof request.body.name === 'string') {
            return { valid: true };
          }
          return {
            valid: false,
            errors: ['name is required and must be a string']
          };
        }
      };

      // Valid request
      const validResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/test-validation',
        headers: {
          'x-api-key': 'test-key',
          'content-type': 'application/json'
        },
        payload: JSON.stringify({ name: 'Test Item' })
      });

      expect(validResponse.statusCode).toBe(200);

      // Invalid request
      const invalidResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/test-validation',
        headers: {
          'x-api-key': 'test-key',
          'content-type': 'application/json'
        },
        payload: JSON.stringify({ invalid: 'data' })
      });

      expect(invalidResponse.statusCode).toBe(400);
      const payload = JSON.parse(invalidResponse.payload);
      expect(payload.errors).toContain('name is required and must be a string');
    });

    it('should serve OpenAPI documentation', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/openapi.json'
      });

      expect(response.statusCode).toBe(200);
      const payload = JSON.parse(response.payload);
      expect(payload.openapi).toBeDefined();
      expect(payload.info).toBeDefined();
      expect(payload.paths).toBeDefined();
    });
  });

  describe('Webhook Endpoints', () => {
    beforeEach(() => {
      // Mock admin authentication for webhook management
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        tenant_id: 1,
        is_active: true,
        permissions: ['admin'],
        roles: ['admin']
      });
    });

    it('should create webhook configuration', async () => {
      const webhookData = {
        url: 'https://example.com/webhook',
        events: ['request.completed', 'rate_limit.exceeded'],
        secret: 'webhook-secret'
      };

      app.db.query = async (query, params) => {
        if (query.includes('INSERT INTO webhooks')) {
          return { rows: [{ id: 1, ...webhookData }] };
        }
        return { rows: [] };
      };

      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/webhooks',
        headers: {
          'x-api-key': 'admin-key',
          'content-type': 'application/json'
        },
        payload: JSON.stringify(webhookData)
      });

      expect(response.statusCode).toBe(201);
      const payload = JSON.parse(response.payload);
      expect(payload.url).toBe(webhookData.url);
      expect(payload.events).toEqual(webhookData.events);
    });

    it('should test webhook delivery', async () => {
      const webhookId = 1;
      let webhookTriggered = false;

      app.webhooks = {
        send: async (url, payload, secret) => {
          webhookTriggered = true;
          return { success: true, statusCode: 200 };
        }
      };

      app.db.query = async (query, params) => {
        if (query.includes('SELECT * FROM webhooks')) {
          return {
            rows: [{
              id: webhookId,
              url: 'https://example.com/webhook',
              events: ['test'],
              secret: 'test-secret'
            }]
          };
        }
        return { rows: [] };
      };

      const response = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/webhooks/${webhookId}/test`,
        headers: { 'x-api-key': 'admin-key' }
      });

      expect(response.statusCode).toBe(200);
      expect(webhookTriggered).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle database connection errors gracefully', async () => {
      // Mock database error
      app.db.query = async () => {
        throw new Error('Database connection failed');
      };

      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/keys',
        headers: { 'x-api-key': 'admin-key' }
      });

      expect(response.statusCode).toBe(500);
      const payload = JSON.parse(response.payload);
      expect(payload.error).toBe('Internal Server Error');
      expect(payload.message).toContain('database');
    });

    it('should validate request content-type', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/keys',
        headers: {
          'x-api-key': 'admin-key',
          'content-type': 'text/plain'
        },
        payload: 'invalid json'
      });

      expect(response.statusCode).toBe(400);
      const payload = JSON.parse(response.payload);
      expect(payload.error).toBe('Bad Request');
    });

    it('should handle malformed JSON gracefully', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/keys',
        headers: {
          'x-api-key': 'admin-key',
          'content-type': 'application/json'
        },
        payload: '{ invalid json }'
      });

      expect(response.statusCode).toBe(400);
      const payload = JSON.parse(response.payload);
      expect(payload.error).toBe('Bad Request');
      expect(payload.message).toContain('JSON');
    });
  });
});
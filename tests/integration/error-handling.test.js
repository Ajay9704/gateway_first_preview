const request = require('supertest');
const { Pool } = require('pg');
const Redis = require('ioredis');

describe('Error Handling Integration Tests', () => {
  let app;
  let db;
  let redis;
  let adminToken;

  beforeAll(async () => {
    // Initialize connections
    db = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'api_gateway_test',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
    });

    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      db: 1,
    });

    const fastify = require('../../src/index');
    app = fastify;

    // Get admin token for tests
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'admin123'
      });
    
    adminToken = loginResponse.body.token;
  });

  afterAll(async () => {
    if (db) await db.end();
    if (redis) redis.disconnect();
  });

  describe('API Error Handling', () => {
    test('handles invalid JSON payload gracefully', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/invalid.*json/i);
      expect(response.body).toHaveProperty('code');
      expect(response.body).toHaveProperty('message');
    });

    test('handles missing required fields', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com'
          // missing password
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/validation/i);
      expect(response.body).toHaveProperty('details');
      expect(response.body.details).toHaveProperty('field');
    });

    test('handles invalid authentication token', async () => {
      const response = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Unauthorized');
      expect(response.body).toHaveProperty('code', 'INVALID_TOKEN');
    });

    test('handles expired authentication token', async () => {
      // Create an expired token (this would need to be implemented in auth service)
      const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.invalid';
      
      const response = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Unauthorized');
    });

    test('handles rate limit exceeded', async () => {
      // Create a test API key with very low rate limit
      const keyResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Rate Limit Test Key',
          permissions: ['read:apis'],
          rate_limit: 2 // Very low limit for testing
        })
        .expect(201);

      const testApiKey = keyResponse.body.key;

      // Make requests up to the limit
      await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', testApiKey)
        .expect(200);

      await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', testApiKey)
        .expect(200);

      // This should be rate limited
      const rateLimitResponse = await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', testApiKey)
        .expect(429);

      expect(rateLimitResponse.body).toHaveProperty('error');
      expect(rateLimitResponse.body.error).toBe('Rate Limit Exceeded');
      expect(rateLimitResponse.headers).toHaveProperty('x-ratelimit-limit');
      expect(rateLimitResponse.headers).toHaveProperty('x-ratelimit-remaining');
      expect(rateLimitResponse.headers).toHaveProperty('retry-after');
    });

    test('handles resource not found', async () => {
      const response = await request(app)
        .get('/api/v1/admin/api-keys/999999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Not Found');
      expect(response.body).toHaveProperty('code', 'RESOURCE_NOT_FOUND');
    });

    test('handles insufficient permissions', async () => {
      // Create a user with limited permissions
      const userResponse = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'limited@test.com',
          name: 'Limited User',
          password: 'limited123',
          role: 'user'
        })
        .expect(201);

      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'limited@test.com',
          password: 'limited123'
        })
        .expect(200);

      const limitedToken = loginResponse.body.token;

      // Try to access admin-only endpoint
      const response = await request(app)
        .get('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${limitedToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Forbidden');
      expect(response.body).toHaveProperty('code', 'INSUFFICIENT_PERMISSIONS');
    });
  });

  describe('Database Error Handling', () => {
    test('handles database connection failure gracefully', async () => {
      // Temporarily break database connection
      const originalQuery = db.query;
      db.query = jest.fn().mockRejectedValue(new Error('Connection terminated'));

      const response = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(500);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Internal Server Error');
      expect(response.body).toHaveProperty('code', 'DATABASE_ERROR');

      // Restore connection
      db.query = originalQuery;
    });

    test('handles database constraint violations', async () => {
      // Try to create duplicate tenant slug
      await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Test',
          slug: 'duplicate-test'
        })
        .expect(201);

      const response = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Duplicate Test 2',
          slug: 'duplicate-test' // Same slug
        })
        .expect(409);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Conflict');
      expect(response.body).toHaveProperty('code', 'DUPLICATE_RESOURCE');
    });
  });

  describe('Redis Error Handling', () => {
    test('handles Redis connection failure gracefully', async () => {
      // Temporarily break Redis connection
      const originalGet = redis.get;
      const originalSet = redis.set;
      redis.get = jest.fn().mockRejectedValue(new Error('Redis connection failed'));
      redis.set = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      // Application should still work without Redis (graceful degradation)
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('redis', 'degraded');

      // Restore Redis connection
      redis.get = originalGet;
      redis.set = originalSet;
    });
  });

  describe('External Service Error Handling', () => {
    test('handles webhook delivery failures', async () => {
      // Create webhook with invalid URL
      const webhookResponse = await request(app)
        .post('/api/v1/admin/webhooks')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          url: 'http://invalid-domain-that-does-not-exist.com/webhook',
          events: ['api_key.created']
        })
        .expect(201);

      const webhookId = webhookResponse.body.id;

      // Trigger webhook by creating API key
      await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Webhook Test Key',
          permissions: ['read:apis']
        })
        .expect(201);

      // Wait for webhook delivery attempt
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Check webhook delivery status
      const deliveryResponse = await request(app)
        .get(`/api/v1/admin/webhooks/${webhookId}/deliveries`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(deliveryResponse.body.length).toBeGreaterThan(0);
      expect(deliveryResponse.body[0]).toHaveProperty('status', 'failed');
      expect(deliveryResponse.body[0]).toHaveProperty('error');
    });

    test('handles payment processing failures', async () => {
      // Mock Stripe failure
      const response = await request(app)
        .post('/api/v1/billing/process-payment')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          amount: 1000,
          currency: 'usd',
          payment_method: 'invalid_payment_method'
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/payment/i);
      expect(response.body).toHaveProperty('code', 'PAYMENT_FAILED');
    });
  });

  describe('Validation Error Handling', () => {
    test('handles OpenAPI schema validation failures', async () => {
      // Assuming we have an endpoint that validates against OpenAPI schema
      const response = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '', // Invalid: empty name
          permissions: 'invalid', // Invalid: should be array
          rate_limit: 'not-a-number' // Invalid: should be number
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Validation Error');
      expect(response.body).toHaveProperty('details');
      expect(Array.isArray(response.body.details)).toBe(true);
      expect(response.body.details.length).toBeGreaterThan(0);
    });

    test('handles malformed request headers', async () => {
      const response = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', 'InvalidFormat')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Unauthorized');
      expect(response.body).toHaveProperty('code', 'INVALID_AUTH_FORMAT');
    });
  });

  describe('Error Response Format Consistency', () => {
    test('all error responses follow standard format', async () => {
      const errorEndpoints = [
        { method: 'get', path: '/api/v1/admin/api-keys', headers: {}, expectedStatus: 401 },
        { method: 'get', path: '/api/v1/admin/api-keys/999999', headers: { Authorization: `Bearer ${adminToken}` }, expectedStatus: 404 },
        { method: 'post', path: '/api/v1/auth/login', headers: {}, body: {}, expectedStatus: 400 },
      ];

      for (const endpoint of errorEndpoints) {
        const response = await request(app)
          [endpoint.method](endpoint.path)
          .set(endpoint.headers)
          .send(endpoint.body || {})
          .expect(endpoint.expectedStatus);

        // Check standard error format
        expect(response.body).toHaveProperty('error');
        expect(response.body).toHaveProperty('message');
        expect(response.body).toHaveProperty('code');
        expect(response.body).toHaveProperty('details');
        
        // Check that error is a string
        expect(typeof response.body.error).toBe('string');
        expect(typeof response.body.message).toBe('string');
        expect(typeof response.body.code).toBe('string');
        
        // Check timestamp format
        if (response.body.details.timestamp) {
          expect(new Date(response.body.details.timestamp).toISOString()).toBe(response.body.details.timestamp);
        }
      }
    });

    test('error responses include request ID for tracing', async () => {
      const response = await request(app)
        .get('/api/v1/admin/api-keys')
        .expect(401);

      expect(response.body.details).toHaveProperty('requestId');
      expect(typeof response.body.details.requestId).toBe('string');
      expect(response.body.details.requestId.length).toBeGreaterThan(0);
    });
  });

  describe('Circuit Breaker and Retry Logic', () => {
    test('implements circuit breaker for external services', async () => {
      // This would test circuit breaker implementation
      // For now, we'll test that the system handles multiple failures gracefully
      const promises = [];
      
      for (let i = 0; i < 10; i++) {
        promises.push(
          request(app)
            .post('/api/v1/admin/webhooks')
            .set('Authorization', `Bearer ${adminToken}`)
            .send({
              url: 'http://invalid-domain.com/webhook',
              events: ['test.event']
            })
        );
      }

      const responses = await Promise.all(promises);
      
      // All should succeed in creating the webhook (circuit breaker doesn't prevent creation)
      expect(responses.every(res => res.status === 201)).toBe(true);
      
      // But delivery attempts should be handled gracefully
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // System should still be responsive
      await request(app)
        .get('/api/v1/health')
        .expect(200);
    });
  });
});
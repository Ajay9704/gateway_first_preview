const request = require('supertest');
const { Pool } = require('pg');
const Redis = require('ioredis');
const WebSocket = require('ws');
const { spawn } = require('child_process');
const path = require('path');

describe('System Integration Tests', () => {
  let app;
  let db;
  let redis;
  let adminDashboardProcess;
  let developerPortalProcess;
  let testTenantId;
  let testApiKey;
  let testUserId;
  let adminToken;

  beforeAll(async () => {
    // Initialize database connection
    db = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'api_gateway_test',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
    });

    // Initialize Redis connection
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      db: 1, // Use test database
    });

    // Start the main gateway application
    const fastify = require('../../src/index');
    app = fastify;

    // Wait for services to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Create test data
    await setupTestData();
  });

  afterAll(async () => {
    // Cleanup test data
    await cleanupTestData();
    
    // Close connections
    if (db) await db.end();
    if (redis) redis.disconnect();
    
    // Stop frontend processes
    if (adminDashboardProcess) {
      adminDashboardProcess.kill();
    }
    if (developerPortalProcess) {
      developerPortalProcess.kill();
    }
  });

  describe('Component Integration', () => {
    test('React dashboard connects to backend APIs with proper error handling', async () => {
      // Test authentication endpoint
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'admin@test.com',
          password: 'admin123'
        })
        .expect(200);

      expect(loginResponse.body).toHaveProperty('token');
      expect(loginResponse.body).toHaveProperty('user');
      adminToken = loginResponse.body.token;

      // Test API key management endpoint
      const apiKeysResponse = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(apiKeysResponse.body)).toBe(true);

      // Test analytics endpoint
      const analyticsResponse = await request(app)
        .get('/api/v1/analytics/metrics')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(analyticsResponse.body).toHaveProperty('metrics');

      // Test error handling for invalid token
      await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      // Test error handling for missing token
      await request(app)
        .get('/api/v1/admin/api-keys')
        .expect(401);
    });

    test('Developer portal integrates with gateway authentication system', async () => {
      // Test developer registration
      const registerResponse = await request(app)
        .post('/api/v1/developer/register')
        .send({
          email: 'developer@test.com',
          name: 'Test Developer',
          password: 'dev123'
        })
        .expect(201);

      expect(registerResponse.body).toHaveProperty('user');
      expect(registerResponse.body).toHaveProperty('token');

      const devToken = registerResponse.body.token;

      // Test developer API key creation
      const createKeyResponse = await request(app)
        .post('/api/v1/developer/api-keys')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          name: 'Test API Key',
          permissions: ['read:apis', 'test:apis']
        })
        .expect(201);

      expect(createKeyResponse.body).toHaveProperty('key');
      expect(createKeyResponse.body).toHaveProperty('id');

      const devApiKey = createKeyResponse.body.key;

      // Test API access with developer key
      await request(app)
        .get('/api/v1/developer/profile')
        .set('X-API-Key', devApiKey)
        .expect(200);

      // Test API documentation access
      const docsResponse = await request(app)
        .get('/api/v1/developer/docs')
        .set('Authorization', `Bearer ${devToken}`)
        .expect(200);

      expect(docsResponse.body).toHaveProperty('apis');
    });

    test('Multi-tenant isolation and data security', async () => {
      // Create two test tenants
      const tenant1Response = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Tenant 1',
          slug: 'tenant-1'
        })
        .expect(201);

      const tenant2Response = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Tenant 2',
          slug: 'tenant-2'
        })
        .expect(201);

      const tenant1Id = tenant1Response.body.id;
      const tenant2Id = tenant2Response.body.id;

      // Create users for each tenant
      const user1Response = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'user1@tenant1.com',
          name: 'User 1',
          password: 'user123',
          tenant_id: tenant1Id,
          role: 'user'
        })
        .expect(201);

      const user2Response = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'user2@tenant2.com',
          name: 'User 2',
          password: 'user123',
          tenant_id: tenant2Id,
          role: 'user'
        })
        .expect(201);

      // Login as tenant users
      const tenant1LoginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'user1@tenant1.com',
          password: 'user123'
        })
        .expect(200);

      const tenant2LoginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'user2@tenant2.com',
          password: 'user123'
        })
        .expect(200);

      const tenant1Token = tenant1LoginResponse.body.token;
      const tenant2Token = tenant2LoginResponse.body.token;

      // Create API keys for each tenant
      const tenant1KeyResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant1Token}`)
        .send({
          name: 'Tenant 1 Key',
          permissions: ['read:apis']
        })
        .expect(201);

      const tenant2KeyResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant2Token}`)
        .send({
          name: 'Tenant 2 Key',
          permissions: ['read:apis']
        })
        .expect(201);

      // Test that tenant 1 cannot see tenant 2's data
      const tenant1KeysResponse = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant1Token}`)
        .expect(200);

      const tenant1Keys = tenant1KeysResponse.body;
      expect(tenant1Keys.every(key => key.tenant_id === tenant1Id)).toBe(true);

      // Test that tenant 2 cannot see tenant 1's data
      const tenant2KeysResponse = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant2Token}`)
        .expect(200);

      const tenant2Keys = tenant2KeysResponse.body;
      expect(tenant2Keys.every(key => key.tenant_id === tenant2Id)).toBe(true);

      // Test analytics isolation
      const tenant1AnalyticsResponse = await request(app)
        .get('/api/v1/analytics/metrics')
        .set('Authorization', `Bearer ${tenant1Token}`)
        .expect(200);

      const tenant2AnalyticsResponse = await request(app)
        .get('/api/v1/analytics/metrics')
        .set('Authorization', `Bearer ${tenant2Token}`)
        .expect(200);

      // Verify tenant isolation in analytics
      expect(tenant1AnalyticsResponse.body.tenant_id).toBe(tenant1Id);
      expect(tenant2AnalyticsResponse.body.tenant_id).toBe(tenant2Id);
    });

    test('Real-time updates and WebSocket connections', async () => {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('WebSocket test timeout'));
        }, 10000);

        // Create WebSocket connection
        const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);
        let messagesReceived = 0;
        const expectedMessages = ['connection_status', 'metrics_update'];

        ws.on('open', () => {
          console.log('WebSocket connected for testing');
          
          // Send a test message to trigger metrics update
          setTimeout(() => {
            request(app)
              .get('/api/v1/analytics/metrics')
              .set('Authorization', `Bearer ${adminToken}`)
              .end(() => {});
          }, 1000);
        });

        ws.on('message', (data) => {
          try {
            const message = JSON.parse(data.toString());
            console.log('Received WebSocket message:', message.type);
            
            if (expectedMessages.includes(message.type)) {
              messagesReceived++;
              
              if (message.type === 'metrics_update') {
                expect(message.data).toHaveProperty('timestamp');
                expect(message.data).toHaveProperty('metrics');
              }
              
              if (messagesReceived >= expectedMessages.length) {
                clearTimeout(timeout);
                ws.close();
                resolve();
              }
            }
          } catch (error) {
            clearTimeout(timeout);
            ws.close();
            reject(error);
          }
        });

        ws.on('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });

        ws.on('close', () => {
          if (messagesReceived < expectedMessages.length) {
            clearTimeout(timeout);
            reject(new Error(`Expected ${expectedMessages.length} messages, received ${messagesReceived}`));
          }
        });
      });
    });
  });

  describe('Cross-Browser Compatibility', () => {
    test('API endpoints return proper CORS headers', async () => {
      const response = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', 'http://localhost:3001')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBeDefined();
      expect(response.headers['access-control-allow-methods']).toBeDefined();
      expect(response.headers['access-control-allow-headers']).toBeDefined();
    });

    test('Content-Type headers are properly set', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      expect(response.headers['content-type']).toMatch(/application\/json/);
    });

    test('Security headers are present', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      // Check for security headers that should be present
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBeDefined();
    });
  });

  describe('Comprehensive System Integration', () => {
    test('End-to-end API workflow', async () => {
      // 1. Admin creates a new tenant
      const tenantResponse = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'E2E Test Tenant',
          slug: 'e2e-test-tenant'
        })
        .expect(201);

      const tenantId = tenantResponse.body.id;

      // 2. Admin creates a user for the tenant
      const userResponse = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'e2e@test.com',
          name: 'E2E User',
          password: 'e2e123',
          tenant_id: tenantId,
          role: 'user'
        })
        .expect(201);

      // 3. User logs in
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'e2e@test.com',
          password: 'e2e123'
        })
        .expect(200);

      const userToken = loginResponse.body.token;

      // 4. User creates an API key
      const apiKeyResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: 'E2E API Key',
          permissions: ['read:apis', 'write:apis'],
          rate_limit: 1000
        })
        .expect(201);

      const apiKey = apiKeyResponse.body.key;

      // 5. Use API key to make requests
      const apiResponse = await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', apiKey)
        .expect(200);

      expect(apiResponse.body).toHaveProperty('message');

      // 6. Check usage analytics
      const usageResponse = await request(app)
        .get('/api/v1/analytics/usage')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(usageResponse.body).toHaveProperty('total_requests');
      expect(usageResponse.body.total_requests).toBeGreaterThan(0);

      // 7. Test rate limiting
      const rateLimitPromises = [];
      for (let i = 0; i < 5; i++) {
        rateLimitPromises.push(
          request(app)
            .get('/api/v1/protected/test')
            .set('X-API-Key', apiKey)
        );
      }

      const rateLimitResponses = await Promise.all(rateLimitPromises);
      expect(rateLimitResponses.every(res => res.status === 200)).toBe(true);

      // 8. Test webhook delivery
      const webhookResponse = await request(app)
        .post('/api/v1/admin/webhooks')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          url: 'http://localhost:3001/webhook-test',
          events: ['api_key.created', 'api_key.used']
        })
        .expect(201);

      expect(webhookResponse.body).toHaveProperty('id');
    });

    test('Error handling and recovery', async () => {
      // Test database connection error handling
      const originalQuery = db.query;
      db.query = jest.fn().mockRejectedValue(new Error('Database connection failed'));

      const errorResponse = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(500);

      expect(errorResponse.body).toHaveProperty('error');
      expect(errorResponse.body.error).toMatch(/database/i);

      // Restore database connection
      db.query = originalQuery;

      // Test Redis connection error handling
      const originalRedisGet = redis.get;
      redis.get = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      // Should still work without Redis (graceful degradation)
      await request(app)
        .get('/api/v1/health')
        .expect(200);

      // Restore Redis connection
      redis.get = originalRedisGet;
    });

    test('Performance and scalability', async () => {
      const startTime = Date.now();
      const concurrentRequests = 50;
      const promises = [];

      // Create concurrent requests
      for (let i = 0; i < concurrentRequests; i++) {
        promises.push(
          request(app)
            .get('/api/v1/health')
            .expect(200)
        );
      }

      const responses = await Promise.all(promises);
      const endTime = Date.now();
      const totalTime = endTime - startTime;

      // All requests should succeed
      expect(responses.length).toBe(concurrentRequests);
      expect(responses.every(res => res.status === 200)).toBe(true);

      // Performance should be reasonable (less than 5 seconds for 50 requests)
      expect(totalTime).toBeLessThan(5000);

      console.log(`Processed ${concurrentRequests} concurrent requests in ${totalTime}ms`);
    });
  });

  // Helper functions
  async function setupTestData() {
    // Create test tenant
    const tenantResult = await db.query(
      'INSERT INTO tenants (name, slug) VALUES ($1, $2) RETURNING id',
      ['Test Tenant', 'test-tenant']
    );
    testTenantId = tenantResult.rows[0].id;

    // Create test admin user
    const userResult = await db.query(
      'INSERT INTO users (email, name, password_hash, tenant_id, role) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      ['admin@test.com', 'Test Admin', '$2b$10$hash', testTenantId, 'admin']
    );
    testUserId = userResult.rows[0].id;

    // Create test API key
    const apiKeyResult = await db.query(
      'INSERT INTO api_keys (key_hash, name, user_id, tenant_id, permissions) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      ['test-key-hash', 'Test API Key', testUserId, testTenantId, JSON.stringify(['read:apis'])]
    );
    testApiKey = apiKeyResult.rows[0].id;
  }

  async function cleanupTestData() {
    // Clean up in reverse order due to foreign key constraints
    await db.query('DELETE FROM api_keys WHERE tenant_id = $1', [testTenantId]);
    await db.query('DELETE FROM users WHERE tenant_id = $1', [testTenantId]);
    await db.query('DELETE FROM tenants WHERE id = $1', [testTenantId]);
    
    // Clean up any test data created during tests
    await db.query('DELETE FROM tenants WHERE slug LIKE $1', ['%test%']);
    await db.query('DELETE FROM users WHERE email LIKE $1', ['%test%']);
  }
});
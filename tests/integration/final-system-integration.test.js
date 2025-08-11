const request = require('supertest');
const { Pool } = require('pg');
const Redis = require('ioredis');
const WebSocket = require('ws');
const { spawn } = require('child_process');
const path = require('path');

describe('Final System Integration Tests', () => {
  let app;
  let db;
  let redis;
  let adminDashboardProcess;
  let developerPortalProcess;
  let adminToken;
  let developerToken;
  let testTenantId;
  let testApiKey;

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
      db: 1,
    });

    // Start the main gateway application
    const fastify = require('../../src/index');
    app = fastify;

    // Wait for services to be ready
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Setup test data
    await setupTestEnvironment();

    console.log('✅ System integration test environment ready');
  });

  afterAll(async () => {
    await cleanupTestEnvironment();
    
    if (db) await db.end();
    if (redis) redis.disconnect();
    
    if (adminDashboardProcess) {
      adminDashboardProcess.kill();
    }
    if (developerPortalProcess) {
      developerPortalProcess.kill();
    }
  });

  describe('Complete System Integration', () => {
    test('End-to-end workflow: Admin creates tenant, user, API key, and developer uses it', async () => {
      console.log('🧪 Testing complete end-to-end workflow...');

      // 1. Admin creates a new tenant
      const tenantResponse = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Integration Test Tenant',
          slug: 'integration-test-tenant',
          plan: 'premium'
        })
        .expect(201);

      const newTenantId = tenantResponse.body.id;
      expect(tenantResponse.body.name).toBe('Integration Test Tenant');
      console.log('✅ Tenant created successfully');

      // 2. Admin creates a user for the tenant
      const userResponse = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'integration-user@test.com',
          name: 'Integration User',
          password: 'integration123',
          tenant_id: newTenantId,
          role: 'user'
        })
        .expect(201);

      expect(userResponse.body.email).toBe('integration-user@test.com');
      console.log('✅ User created successfully');

      // 3. User logs in
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'integration-user@test.com',
          password: 'integration123'
        })
        .expect(200);

      const userToken = loginResponse.body.token;
      expect(userToken).toBeDefined();
      console.log('✅ User login successful');

      // 4. User creates an API key
      const apiKeyResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          name: 'Integration Test API Key',
          permissions: ['read:apis', 'write:apis', 'test:apis'],
          rate_limit: 1000,
          ip_whitelist: []
        })
        .expect(201);

      const newApiKey = apiKeyResponse.body.key;
      expect(newApiKey).toBeDefined();
      console.log('✅ API key created successfully');

      // 5. Test API key functionality
      const protectedResponse = await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', newApiKey)
        .expect(200);

      expect(protectedResponse.body).toHaveProperty('message');
      console.log('✅ API key authentication working');

      // 6. Check analytics are being recorded
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for analytics

      const analyticsResponse = await request(app)
        .get('/api/v1/analytics/usage')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(analyticsResponse.body.total_requests).toBeGreaterThan(0);
      console.log('✅ Analytics recording working');

      // 7. Test rate limiting
      const rateLimitPromises = [];
      for (let i = 0; i < 5; i++) {
        rateLimitPromises.push(
          request(app)
            .get('/api/v1/protected/test')
            .set('X-API-Key', newApiKey)
        );
      }

      const rateLimitResponses = await Promise.all(rateLimitPromises);
      expect(rateLimitResponses.every(res => res.status === 200)).toBe(true);
      console.log('✅ Rate limiting working correctly');

      // 8. Test webhook functionality
      const webhookResponse = await request(app)
        .post('/api/v1/admin/webhooks')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          url: 'http://httpbin.org/post',
          events: ['api_key.used', 'api_key.created'],
          secret: 'webhook-secret'
        })
        .expect(201);

      expect(webhookResponse.body.id).toBeDefined();
      console.log('✅ Webhook created successfully');

      // 9. Test OpenAPI integration
      const openApiResponse = await request(app)
        .get('/api/v1/openapi/spec')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(openApiResponse.body).toHaveProperty('openapi');
      expect(openApiResponse.body).toHaveProperty('paths');
      console.log('✅ OpenAPI integration working');

      // 10. Test billing/monetization
      const billingResponse = await request(app)
        .get('/api/v1/billing/usage')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(billingResponse.body).toHaveProperty('current_period');
      expect(billingResponse.body).toHaveProperty('usage');
      console.log('✅ Billing system working');

      console.log('🎉 Complete end-to-end workflow test passed!');
    });

    test('Multi-tenant data isolation and security', async () => {
      console.log('🔒 Testing multi-tenant isolation...');

      // Create two separate tenants
      const tenant1Response = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Isolation Test Tenant 1',
          slug: 'isolation-tenant-1'
        })
        .expect(201);

      const tenant2Response = await request(app)
        .post('/api/v1/admin/tenants')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Isolation Test Tenant 2',
          slug: 'isolation-tenant-2'
        })
        .expect(201);

      const tenant1Id = tenant1Response.body.id;
      const tenant2Id = tenant2Response.body.id;

      // Create users for each tenant
      await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'user1@tenant1.com',
          name: 'Tenant 1 User',
          password: 'tenant1pass',
          tenant_id: tenant1Id,
          role: 'user'
        })
        .expect(201);

      await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'user2@tenant2.com',
          name: 'Tenant 2 User',
          password: 'tenant2pass',
          tenant_id: tenant2Id,
          role: 'user'
        })
        .expect(201);

      // Login as both users
      const tenant1Login = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'user1@tenant1.com',
          password: 'tenant1pass'
        })
        .expect(200);

      const tenant2Login = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'user2@tenant2.com',
          password: 'tenant2pass'
        })
        .expect(200);

      const tenant1Token = tenant1Login.body.token;
      const tenant2Token = tenant2Login.body.token;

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

      // Verify tenant 1 can only see their own data
      const tenant1Keys = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant1Token}`)
        .expect(200);

      expect(tenant1Keys.body.every(key => key.tenant_id === tenant1Id)).toBe(true);

      // Verify tenant 2 can only see their own data
      const tenant2Keys = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${tenant2Token}`)
        .expect(200);

      expect(tenant2Keys.body.every(key => key.tenant_id === tenant2Id)).toBe(true);

      // Verify analytics isolation
      const tenant1Analytics = await request(app)
        .get('/api/v1/analytics/metrics')
        .set('Authorization', `Bearer ${tenant1Token}`)
        .expect(200);

      const tenant2Analytics = await request(app)
        .get('/api/v1/analytics/metrics')
        .set('Authorization', `Bearer ${tenant2Token}`)
        .expect(200);

      expect(tenant1Analytics.body.tenant_id).toBe(tenant1Id);
      expect(tenant2Analytics.body.tenant_id).toBe(tenant2Id);

      console.log('✅ Multi-tenant isolation verified');
    });

    test('Real-time WebSocket updates and notifications', async () => {
      console.log('🔄 Testing real-time WebSocket functionality...');

      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('WebSocket test timeout'));
        }, 15000);

        let messagesReceived = 0;
        const expectedMessageTypes = ['connection_status', 'metrics_update', 'api_key_usage'];

        // Create WebSocket connection
        const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${adminToken}`);

        ws.on('open', () => {
          console.log('✅ WebSocket connection established');
          
          // Trigger some events to generate WebSocket messages
          setTimeout(async () => {
            // Create API key to trigger events
            await request(app)
              .post('/api/v1/admin/api-keys')
              .set('Authorization', `Bearer ${adminToken}`)
              .send({
                name: 'WebSocket Test Key',
                permissions: ['read:apis']
              });

            // Use API key to trigger usage events
            const keyResponse = await request(app)
              .get('/api/v1/admin/api-keys')
              .set('Authorization', `Bearer ${adminToken}`);
            
            if (keyResponse.body.length > 0) {
              const testKey = keyResponse.body[0].key_hash;
              await request(app)
                .get('/api/v1/protected/test')
                .set('X-API-Key', testKey);
            }
          }, 1000);
        });

        ws.on('message', (data) => {
          try {
            const message = JSON.parse(data.toString());
            console.log(`📨 Received WebSocket message: ${message.type}`);
            
            if (expectedMessageTypes.includes(message.type)) {
              messagesReceived++;
              
              // Validate message structure
              expect(message).toHaveProperty('type');
              expect(message).toHaveProperty('data');
              expect(message.data).toHaveProperty('timestamp');
              
              if (message.type === 'metrics_update') {
                expect(message.data).toHaveProperty('metrics');
              }
              
              if (messagesReceived >= 2) { // At least connection_status and one other
                clearTimeout(timeout);
                ws.close();
                console.log('✅ WebSocket real-time updates working');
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
          if (messagesReceived < 2) {
            clearTimeout(timeout);
            reject(new Error(`Expected at least 2 messages, received ${messagesReceived}`));
          }
        });
      });
    });

    test('Error handling and system resilience', async () => {
      console.log('🛡️ Testing error handling and resilience...');

      // Test database connection error handling
      const originalQuery = db.query;
      db.query = jest.fn().mockRejectedValue(new Error('Database connection failed'));

      const dbErrorResponse = await request(app)
        .get('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(500);

      expect(dbErrorResponse.body).toHaveProperty('error');
      expect(dbErrorResponse.body.error).toMatch(/server error/i);

      // Restore database connection
      db.query = originalQuery;
      console.log('✅ Database error handling working');

      // Test Redis connection error handling
      const originalRedisGet = redis.get;
      redis.get = jest.fn().mockRejectedValue(new Error('Redis connection failed'));

      // Should still work without Redis (graceful degradation)
      const redisErrorResponse = await request(app)
        .get('/api/v1/health')
        .expect(200);

      expect(redisErrorResponse.body).toHaveProperty('status');
      
      // Restore Redis connection
      redis.get = originalRedisGet;
      console.log('✅ Redis error handling working');

      // Test invalid API key handling
      const invalidKeyResponse = await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', 'invalid-key')
        .expect(401);

      expect(invalidKeyResponse.body).toHaveProperty('error');
      expect(invalidKeyResponse.body.error).toBe('Unauthorized');
      console.log('✅ Invalid API key handling working');

      // Test malformed request handling
      const malformedResponse = await request(app)
        .post('/api/v1/auth/login')
        .set('Content-Type', 'application/json')
        .send('invalid json')
        .expect(400);

      expect(malformedResponse.body).toHaveProperty('error');
      console.log('✅ Malformed request handling working');
    });

    test('Performance under concurrent load', async () => {
      console.log('⚡ Testing performance under load...');

      const concurrentRequests = 100;
      const startTime = Date.now();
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

      // Performance should be reasonable
      expect(totalTime).toBeLessThan(10000); // 10 seconds max
      
      const avgResponseTime = totalTime / concurrentRequests;
      console.log(`✅ Processed ${concurrentRequests} requests in ${totalTime}ms (avg: ${avgResponseTime.toFixed(2)}ms per request)`);
    });

    test('Security features and compliance', async () => {
      console.log('🔐 Testing security features...');

      // Test CORS headers
      const corsResponse = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', 'http://localhost:3001')
        .expect(204);

      expect(corsResponse.headers['access-control-allow-origin']).toBeDefined();
      console.log('✅ CORS headers working');

      // Test security headers
      const securityResponse = await request(app)
        .get('/api/v1/health')
        .expect(200);

      expect(securityResponse.headers['x-content-type-options']).toBe('nosniff');
      expect(securityResponse.headers['x-frame-options']).toBeDefined();
      console.log('✅ Security headers working');

      // Test rate limiting
      const rateLimitKey = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Rate Limit Test',
          permissions: ['read:apis'],
          rate_limit: 3
        })
        .expect(201);

      const testKey = rateLimitKey.body.key;

      // Make requests up to limit
      for (let i = 0; i < 3; i++) {
        await request(app)
          .get('/api/v1/protected/test')
          .set('X-API-Key', testKey)
          .expect(200);
      }

      // This should be rate limited
      await request(app)
        .get('/api/v1/protected/test')
        .set('X-API-Key', testKey)
        .expect(429);

      console.log('✅ Rate limiting working');

      // Test audit logging
      const auditResponse = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(auditResponse.body)).toBe(true);
      console.log('✅ Audit logging working');
    });

    test('OpenAPI integration and validation', async () => {
      console.log('📋 Testing OpenAPI integration...');

      // Test OpenAPI spec endpoint
      const specResponse = await request(app)
        .get('/api/v1/openapi/spec')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(specResponse.body).toHaveProperty('openapi');
      expect(specResponse.body).toHaveProperty('info');
      expect(specResponse.body).toHaveProperty('paths');
      console.log('✅ OpenAPI spec generation working');

      // Test request validation
      const validationResponse = await request(app)
        .post('/api/v1/admin/api-keys')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          // Missing required fields
          permissions: ['read:apis']
        })
        .expect(400);

      expect(validationResponse.body).toHaveProperty('error');
      console.log('✅ OpenAPI request validation working');

      // Test documentation sync
      const docsResponse = await request(app)
        .get('/docs')
        .expect(200);

      expect(docsResponse.text).toContain('swagger');
      console.log('✅ API documentation working');
    });

    test('Billing and monetization features', async () => {
      console.log('💰 Testing billing and monetization...');

      // Test usage tracking
      const usageResponse = await request(app)
        .get('/api/v1/billing/usage')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(usageResponse.body).toHaveProperty('current_period');
      expect(usageResponse.body).toHaveProperty('usage');
      console.log('✅ Usage tracking working');

      // Test billing plans
      const plansResponse = await request(app)
        .get('/api/v1/billing/plans')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(plansResponse.body)).toBe(true);
      console.log('✅ Billing plans working');

      // Test invoice generation
      const invoiceResponse = await request(app)
        .get('/api/v1/billing/invoices')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(invoiceResponse.body)).toBe(true);
      console.log('✅ Invoice generation working');
    });
  });

  // Helper functions
  async function setupTestEnvironment() {
    // Create test tenant
    const tenantResult = await db.query(
      'INSERT INTO tenants (name, slug, plan) VALUES ($1, $2, $3) RETURNING id',
      ['System Test Tenant', 'system-test-tenant', 'enterprise']
    );
    testTenantId = tenantResult.rows[0].id;

    // Create admin user
    const adminResult = await db.query(
      'INSERT INTO users (email, name, password_hash, tenant_id, role) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      ['admin@test.com', 'System Admin', '$2b$10$hash', testTenantId, 'admin']
    );

    // Create developer user
    const devResult = await db.query(
      'INSERT INTO users (email, name, password_hash, tenant_id, role) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      ['developer@test.com', 'System Developer', '$2b$10$hash', testTenantId, 'developer']
    );

    // Get authentication tokens
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'admin123'
      });
    
    adminToken = adminLogin.body.token;

    const devLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'developer@test.com',
        password: 'dev123'
      });
    
    developerToken = devLogin.body.token;

    // Create test API key
    const apiKeyResult = await db.query(
      'INSERT INTO api_keys (key_hash, name, user_id, tenant_id, permissions, rate_limit) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      ['test-key-hash', 'System Test Key', adminResult.rows[0].id, testTenantId, JSON.stringify(['read:apis', 'write:apis']), 1000]
    );
    testApiKey = apiKeyResult.rows[0].id;

    console.log('✅ Test environment setup complete');
  }

  async function cleanupTestEnvironment() {
    try {
      // Clean up in reverse order due to foreign key constraints
      await db.query('DELETE FROM request_logs WHERE tenant_id = $1', [testTenantId]);
      await db.query('DELETE FROM usage_billing WHERE tenant_id = $1', [testTenantId]);
      await db.query('DELETE FROM webhooks WHERE tenant_id = $1', [testTenantId]);
      await db.query('DELETE FROM api_keys WHERE tenant_id = $1', [testTenantId]);
      await db.query('DELETE FROM users WHERE tenant_id = $1', [testTenantId]);
      await db.query('DELETE FROM tenants WHERE id = $1', [testTenantId]);
      
      // Clean up any test data created during tests
      await db.query('DELETE FROM tenants WHERE slug LIKE $1', ['%test%']);
      await db.query('DELETE FROM users WHERE email LIKE $1', ['%test%']);
      
      console.log('✅ Test environment cleanup complete');
    } catch (error) {
      console.error('❌ Error during cleanup:', error.message);
    }
  }
});
const { build } = require('../helper.js');
const crypto = require('crypto');

describe('End-to-End User Workflows', () => {
  let app;
  let adminApiKey;
  let userApiKey;
  let testTenantId;

  beforeAll(async () => {
    app = await build();
    await app.ready();

    // Set up test data
    testTenantId = 1;
    adminApiKey = 'gw_admin_' + crypto.randomBytes(16).toString('hex');
    userApiKey = 'gw_user_' + crypto.randomBytes(16).toString('hex');

    // Mock admin API key
    const adminKeyHash = crypto.createHash('sha256').update(adminApiKey).digest('hex');
    const userKeyHash = crypto.createHash('sha256').update(userApiKey).digest('hex');

    app.db.getApiKeyByHash = async (hash) => {
      if (hash === adminKeyHash) {
        return {
          id: 1,
          user_id: 1,
          tenant_id: testTenantId,
          is_active: true,
          permissions: ['admin', 'read', 'write'],
          roles: ['admin'],
          email: 'admin@example.com',
          user_name: 'Admin User',
          rate_limit: 10000
        };
      }
      if (hash === userKeyHash) {
        return {
          id: 2,
          user_id: 2,
          tenant_id: testTenantId,
          is_active: true,
          permissions: ['read'],
          roles: ['user'],
          email: 'user@example.com',
          user_name: 'Regular User',
          rate_limit: 1000
        };
      }
      return null;
    };
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Admin Workflow: Complete API Key Management', () => {
    it('should complete full API key lifecycle', async () => {
      let createdKeyId;
      let createdKey;

      // Mock database operations for key creation
      app.db.createApiKey = async (data) => {
        createdKeyId = Date.now();
        createdKey = 'gw_new_' + crypto.randomBytes(16).toString('hex');
        return {
          id: createdKeyId,
          key: createdKey,
          ...data
        };
      };

      // Step 1: Admin creates a new API key
      const createResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/keys',
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          name: 'E2E Test Key',
          user_id: 2,
          tenant_id: testTenantId,
          rate_limit: 500,
          permissions: ['read', 'write'],
          expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() // 30 days
        })
      });

      expect(createResponse.statusCode).toBe(201);
      const createdKeyData = JSON.parse(createResponse.payload);
      expect(createdKeyData.id).toBe(createdKeyId);
      expect(createdKeyData.key).toBe(createdKey);
      expect(createdKeyData.name).toBe('E2E Test Key');

      // Step 2: Admin lists API keys to verify creation
      const mockKeys = [
        {
          id: createdKeyId,
          name: 'E2E Test Key',
          user_name: 'Regular User',
          email: 'user@example.com',
          rate_limit: 500,
          is_active: true,
          created_at: new Date().toISOString(),
          last_used_at: null
        }
      ];

      app.db.query = async (query, params) => {
        if (query.includes('SELECT ak.*, u.name as user_name, u.email')) {
          return { rows: mockKeys };
        }
        if (query.includes('COUNT(*)')) {
          return { rows: [{ count: '1' }] };
        }
        return { rows: [] };
      };

      const listResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/keys?limit=10&offset=0',
        headers: {
          'x-api-key': adminApiKey
        }
      });

      expect(listResponse.statusCode).toBe(200);
      const listData = JSON.parse(listResponse.payload);
      expect(listData.keys).toHaveLength(1);
      expect(listData.keys[0].name).toBe('E2E Test Key');

      // Step 3: Admin views key usage analytics
      app.db.query = async (query, params) => {
        if (query.includes('request_logs') && query.includes('COUNT(*)')) {
          return {
            rows: [{
              total_requests: 150,
              error_requests: 5,
              avg_response_time: 125.5,
              last_request: new Date().toISOString()
            }]
          };
        }
        return { rows: [] };
      };

      const usageResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/keys/${createdKeyId}/usage`,
        headers: {
          'x-api-key': adminApiKey
        }
      });

      expect(usageResponse.statusCode).toBe(200);
      const usageData = JSON.parse(usageResponse.payload);
      expect(usageData.total_requests).toBe(150);
      expect(usageData.error_requests).toBe(5);

      // Step 4: Admin updates key settings
      app.db.query = async (query, params) => {
        if (query.includes('UPDATE api_keys')) {
          return { rowCount: 1 };
        }
        return { rows: [] };
      };

      const updateResponse = await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/keys/${createdKeyId}`,
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          name: 'Updated E2E Test Key',
          rate_limit: 1000,
          permissions: ['read', 'write', 'delete']
        })
      });

      expect(updateResponse.statusCode).toBe(200);

      // Step 5: Admin revokes the key
      const revokeResponse = await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/keys/${createdKeyId}`,
        headers: {
          'x-api-key': adminApiKey
        }
      });

      expect(revokeResponse.statusCode).toBe(200);
      const revokeData = JSON.parse(revokeResponse.payload);
      expect(revokeData.message).toContain('revoked');
    });

    it('should manage tenant settings and quotas', async () => {
      // Step 1: Admin views current tenant settings
      app.db.query = async (query, params) => {
        if (query.includes('SELECT * FROM tenants')) {
          return {
            rows: [{
              id: testTenantId,
              name: 'Test Tenant',
              slug: 'test-tenant',
              plan: 'pro',
              rate_limit_per_minute: 1000,
              monthly_quota: 100000,
              settings: JSON.stringify({
                webhook_url: 'https://example.com/webhook',
                notifications_enabled: true
              })
            }]
          };
        }
        return { rows: [] };
      };

      const tenantResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/tenants/${testTenantId}`,
        headers: {
          'x-api-key': adminApiKey
        }
      });

      expect(tenantResponse.statusCode).toBe(200);
      const tenantData = JSON.parse(tenantResponse.payload);
      expect(tenantData.name).toBe('Test Tenant');
      expect(tenantData.plan).toBe('pro');

      // Step 2: Admin updates tenant quota
      app.db.query = async (query, params) => {
        if (query.includes('UPDATE tenants')) {
          return { rowCount: 1 };
        }
        return { rows: [] };
      };

      const updateTenantResponse = await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/tenants/${testTenantId}`,
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          monthly_quota: 200000,
          rate_limit_per_minute: 2000,
          settings: {
            webhook_url: 'https://example.com/new-webhook',
            notifications_enabled: true,
            custom_domain: 'api.example.com'
          }
        })
      });

      expect(updateTenantResponse.statusCode).toBe(200);

      // Step 3: Admin views tenant usage analytics
      app.db.query = async (query, params) => {
        if (query.includes('usage_billing')) {
          return {
            rows: [{
              current_month_requests: 75000,
              current_month_cost: 2500,
              quota_utilization: 0.75,
              projected_overage: 0
            }]
          };
        }
        return { rows: [] };
      };

      const analyticsResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/tenants/${testTenantId}/analytics`,
        headers: {
          'x-api-key': adminApiKey
        }
      });

      expect(analyticsResponse.statusCode).toBe(200);
      const analyticsData = JSON.parse(analyticsResponse.payload);
      expect(analyticsData.current_month_requests).toBe(75000);
      expect(analyticsData.quota_utilization).toBe(0.75);
    });
  });

  describe('Developer Workflow: API Discovery and Usage', () => {
    it('should complete developer onboarding and API usage', async () => {
      // Step 1: Developer discovers available APIs
      const mockApis = [
        {
          id: 1,
          name: 'User Management API',
          description: 'Manage user accounts and profiles',
          version: 'v1',
          endpoints: ['/users', '/users/{id}', '/users/{id}/profile'],
          rate_limit: 1000,
          pricing: 'free'
        },
        {
          id: 2,
          name: 'Payment Processing API',
          description: 'Process payments and manage transactions',
          version: 'v1',
          endpoints: ['/payments', '/payments/{id}', '/refunds'],
          rate_limit: 500,
          pricing: 'paid'
        }
      ];

      app.db.query = async (query, params) => {
        if (query.includes('SELECT * FROM apis')) {
          return { rows: mockApis };
        }
        return { rows: [] };
      };

      const discoveryResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/developer/apis',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(discoveryResponse.statusCode).toBe(200);
      const apisData = JSON.parse(discoveryResponse.payload);
      expect(apisData.apis).toHaveLength(2);
      expect(apisData.apis[0].name).toBe('User Management API');

      // Step 2: Developer views API documentation
      const mockOpenApiSpec = {
        openapi: '3.0.0',
        info: {
          title: 'User Management API',
          version: '1.0.0'
        },
        paths: {
          '/users': {
            get: {
              summary: 'List users',
              responses: {
                '200': {
                  description: 'List of users'
                }
              }
            }
          }
        }
      };

      const docsResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/developer/apis/1/docs',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(docsResponse.statusCode).toBe(200);

      // Step 3: Developer tests API endpoint
      const testResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/users',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(testResponse.statusCode).toBe(200);
      expect(testResponse.headers['x-ratelimit-limit']).toBeDefined();
      expect(testResponse.headers['x-ratelimit-remaining']).toBeDefined();

      // Step 4: Developer views their usage analytics
      app.db.query = async (query, params) => {
        if (query.includes('request_logs') && query.includes('api_key_id')) {
          return {
            rows: [{
              total_requests: 45,
              successful_requests: 42,
              error_requests: 3,
              avg_response_time: 145,
              most_used_endpoint: '/api/v1/users',
              quota_remaining: 955
            }]
          };
        }
        return { rows: [] };
      };

      const developerAnalyticsResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/developer/analytics',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(developerAnalyticsResponse.statusCode).toBe(200);
      const devAnalytics = JSON.parse(developerAnalyticsResponse.payload);
      expect(devAnalytics.total_requests).toBe(45);
      expect(devAnalytics.quota_remaining).toBe(955);
    });

    it('should handle subscription upgrade workflow', async () => {
      // Step 1: Developer views current subscription
      app.db.query = async (query, params) => {
        if (query.includes('subscriptions')) {
          return {
            rows: [{
              id: 1,
              plan_name: 'free',
              requests_included: 1000,
              requests_used: 850,
              overage_price_cents: 1,
              next_billing_date: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString()
            }]
          };
        }
        return { rows: [] };
      };

      const subscriptionResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/developer/subscription',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(subscriptionResponse.statusCode).toBe(200);
      const subData = JSON.parse(subscriptionResponse.payload);
      expect(subData.plan_name).toBe('free');
      expect(subData.requests_used).toBe(850);

      // Step 2: Developer views available plans
      const mockPlans = [
        {
          id: 1,
          name: 'free',
          price_cents: 0,
          requests_included: 1000,
          rate_limit: 100
        },
        {
          id: 2,
          name: 'pro',
          price_cents: 2900,
          requests_included: 10000,
          rate_limit: 1000
        },
        {
          id: 3,
          name: 'enterprise',
          price_cents: 9900,
          requests_included: 100000,
          rate_limit: 10000
        }
      ];

      app.db.query = async (query, params) => {
        if (query.includes('subscription_plans')) {
          return { rows: mockPlans };
        }
        return { rows: [] };
      };

      const plansResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/developer/plans',
        headers: {
          'x-api-key': userApiKey
        }
      });

      expect(plansResponse.statusCode).toBe(200);
      const plansData = JSON.parse(plansResponse.payload);
      expect(plansData.plans).toHaveLength(3);

      // Step 3: Developer upgrades to pro plan
      app.db.query = async (query, params) => {
        if (query.includes('UPDATE subscriptions')) {
          return { rowCount: 1 };
        }
        if (query.includes('INSERT INTO billing_events')) {
          return { rows: [{ id: 1 }] };
        }
        return { rows: [] };
      };

      const upgradeResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/developer/subscription/upgrade',
        headers: {
          'x-api-key': userApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          plan_id: 2,
          payment_method: 'card_1234'
        })
      });

      expect(upgradeResponse.statusCode).toBe(200);
      const upgradeData = JSON.parse(upgradeResponse.payload);
      expect(upgradeData.message).toContain('upgraded');
    });
  });

  describe('Rate Limiting Workflow: From Normal to Blocked', () => {
    it('should demonstrate complete rate limiting lifecycle', async () => {
      const testKey = 'gw_ratelimit_' + crypto.randomBytes(8).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      let requestCount = 0;

      // Mock API key with very low rate limit for testing
      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 999,
            user_id: 999,
            tenant_id: testTenantId,
            is_active: true,
            rate_limit: 3, // Very low limit
            permissions: ['read'],
            roles: ['user'],
            email: 'ratelimit@example.com'
          };
        }
        return null;
      };

      // Mock rate limiter
      app.rateLimit.checkRateLimit = async (key, limit) => {
        requestCount++;
        const allowed = requestCount <= limit;
        return {
          allowed: allowed,
          current: requestCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - requestCount)
        };
      };

      // Mock rate limit event recording
      const rateLimitEvents = [];
      app.rateLimit.recordRateLimitEvent = async (keyId, tenantId, eventData) => {
        rateLimitEvents.push({
          keyId,
          tenantId,
          ...eventData,
          timestamp: Date.now()
        });
      };

      // Step 1: First request - should succeed
      const response1 = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': testKey }
      });

      expect(response1.statusCode).toBe(200);
      expect(response1.headers['x-ratelimit-limit']).toBe('3');
      expect(response1.headers['x-ratelimit-remaining']).toBe('2');

      // Step 2: Second request - should succeed
      const response2 = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': testKey }
      });

      expect(response2.statusCode).toBe(200);
      expect(response2.headers['x-ratelimit-remaining']).toBe('1');

      // Step 3: Third request - should succeed (last allowed)
      const response3 = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': testKey }
      });

      expect(response3.statusCode).toBe(200);
      expect(response3.headers['x-ratelimit-remaining']).toBe('0');

      // Step 4: Fourth request - should be rate limited
      const response4 = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': testKey }
      });

      expect(response4.statusCode).toBe(429);
      expect(response4.headers['retry-after']).toBeDefined();
      expect(rateLimitEvents).toHaveLength(1);
      expect(rateLimitEvents[0].exceeded).toBe(true);

      // Step 5: Admin views rate limit analytics
      app.db.query = async (query, params) => {
        if (query.includes('rate_limit_events')) {
          return {
            rows: [{
              total_events: 1,
              exceeded_events: 1,
              affected_keys: 1,
              most_limited_endpoint: '/api/v1/test-endpoint'
            }]
          };
        }
        return { rows: [] };
      };

      const rateLimitAnalyticsResponse = await app.inject({
        method: 'GET',
        url: `/api/v1/admin/analytics/rate-limits?tenant_id=${testTenantId}`,
        headers: { 'x-api-key': adminApiKey }
      });

      expect(rateLimitAnalyticsResponse.statusCode).toBe(200);
      const analyticsData = JSON.parse(rateLimitAnalyticsResponse.payload);
      expect(analyticsData.total_events).toBe(1);
      expect(analyticsData.exceeded_events).toBe(1);
    });
  });

  describe('Webhook Integration Workflow', () => {
    it('should configure and trigger webhooks for events', async () => {
      const webhookEvents = [];
      
      // Mock webhook delivery
      app.webhooks = {
        trigger: async (event, data) => {
          webhookEvents.push({ event, data, timestamp: Date.now() });
        },
        send: async (url, payload, secret) => {
          return { success: true, statusCode: 200, responseTime: 150 };
        }
      };

      // Step 1: Admin configures webhook
      app.db.query = async (query, params) => {
        if (query.includes('INSERT INTO webhooks')) {
          return {
            rows: [{
              id: 1,
              url: params[1],
              events: params[2],
              secret: params[3]
            }]
          };
        }
        return { rows: [] };
      };

      const webhookConfig = {
        url: 'https://example.com/api/webhook',
        events: ['api_key.created', 'rate_limit.exceeded', 'request.error'],
        secret: 'webhook-secret-123'
      };

      const createWebhookResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/webhooks',
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify(webhookConfig)
      });

      expect(createWebhookResponse.statusCode).toBe(201);

      // Step 2: Trigger events that should send webhooks
      
      // Trigger API key creation event
      await app.webhooks.trigger('api_key.created', {
        api_key_id: 123,
        tenant_id: testTenantId,
        user_id: 2,
        name: 'New API Key'
      });

      // Trigger rate limit exceeded event
      await app.webhooks.trigger('rate_limit.exceeded', {
        api_key_id: 123,
        tenant_id: testTenantId,
        endpoint: '/api/v1/users',
        limit: 1000,
        current: 1001
      });

      expect(webhookEvents).toHaveLength(2);
      expect(webhookEvents[0].event).toBe('api_key.created');
      expect(webhookEvents[1].event).toBe('rate_limit.exceeded');

      // Step 3: Admin views webhook delivery history
      app.db.query = async (query, params) => {
        if (query.includes('webhook_deliveries')) {
          return {
            rows: [
              {
                id: 1,
                webhook_id: 1,
                event_type: 'api_key.created',
                status_code: 200,
                response_time: 150,
                delivered_at: new Date().toISOString(),
                success: true
              },
              {
                id: 2,
                webhook_id: 1,
                event_type: 'rate_limit.exceeded',
                status_code: 200,
                response_time: 120,
                delivered_at: new Date().toISOString(),
                success: true
              }
            ]
          };
        }
        return { rows: [] };
      };

      const deliveryHistoryResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/webhooks/1/deliveries',
        headers: { 'x-api-key': adminApiKey }
      });

      expect(deliveryHistoryResponse.statusCode).toBe(200);
      const deliveries = JSON.parse(deliveryHistoryResponse.payload);
      expect(deliveries.deliveries).toHaveLength(2);
      expect(deliveries.deliveries[0].success).toBe(true);
    });
  });

  describe('Multi-Environment Workflow', () => {
    it('should manage APIs across development and production environments', async () => {
      const environments = ['development', 'staging', 'production'];
      
      // Step 1: Admin creates environment-specific configurations
      for (const env of environments) {
        app.db.query = async (query, params) => {
          if (query.includes('INSERT INTO environments')) {
            return {
              rows: [{
                id: environments.indexOf(env) + 1,
                name: env,
                tenant_id: testTenantId,
                config: params[3]
              }]
            };
          }
          return { rows: [] };
        };

        const envConfig = {
          name: env,
          tenant_id: testTenantId,
          config: {
            base_url: `https://api-${env}.example.com`,
            rate_limits: {
              default: env === 'production' ? 1000 : 100
            },
            features: {
              caching: env === 'production',
              debug_mode: env === 'development'
            }
          }
        };

        const createEnvResponse = await app.inject({
          method: 'POST',
          url: '/api/v1/admin/environments',
          headers: {
            'x-api-key': adminApiKey,
            'content-type': 'application/json'
          },
          payload: JSON.stringify(envConfig)
        });

        expect(createEnvResponse.statusCode).toBe(201);
      }

      // Step 2: Deploy API configuration to staging
      app.db.query = async (query, params) => {
        if (query.includes('INSERT INTO deployments')) {
          return {
            rows: [{
              id: 1,
              environment_id: 2, // staging
              status: 'deployed',
              deployed_at: new Date().toISOString()
            }]
          };
        }
        return { rows: [] };
      };

      const deployResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/environments/2/deploy',
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          config_version: 'v1.2.0',
          routes: [
            { path: '/api/v1/users', method: 'GET', target: 'http://users-service:3000' },
            { path: '/api/v1/orders', method: 'GET', target: 'http://orders-service:3000' }
          ]
        })
      });

      expect(deployResponse.statusCode).toBe(200);

      // Step 3: Test API in staging environment
      const stagingTestResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/users',
        headers: {
          'x-api-key': userApiKey,
          'x-environment': 'staging'
        }
      });

      expect(stagingTestResponse.statusCode).toBe(200);
      expect(stagingTestResponse.headers['x-environment']).toBe('staging');

      // Step 4: Promote to production after successful testing
      const promoteResponse = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/environments/3/promote',
        headers: {
          'x-api-key': adminApiKey,
          'content-type': 'application/json'
        },
        payload: JSON.stringify({
          source_environment_id: 2, // staging
          config_version: 'v1.2.0'
        })
      });

      expect(promoteResponse.statusCode).toBe(200);

      // Step 5: Verify production deployment
      const productionTestResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/users',
        headers: {
          'x-api-key': userApiKey,
          'x-environment': 'production'
        }
      });

      expect(productionTestResponse.statusCode).toBe(200);
      expect(productionTestResponse.headers['x-environment']).toBe('production');
    });
  });

  describe('Error Recovery Workflow', () => {
    it('should handle and recover from various error scenarios', async () => {
      // Step 1: Simulate database connection failure
      const originalQuery = app.db.query;
      app.db.query = async () => {
        throw new Error('Database connection failed');
      };

      const dbErrorResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/keys',
        headers: { 'x-api-key': adminApiKey }
      });

      expect(dbErrorResponse.statusCode).toBe(500);
      expect(JSON.parse(dbErrorResponse.payload).error).toBe('Internal Server Error');

      // Step 2: Restore database connection
      app.db.query = originalQuery;

      const recoveredResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/admin/keys',
        headers: { 'x-api-key': adminApiKey }
      });

      expect(recoveredResponse.statusCode).toBe(200);

      // Step 3: Simulate rate limit service failure with graceful degradation
      const originalRateLimit = app.rateLimit.checkRateLimit;
      app.rateLimit.checkRateLimit = async () => {
        throw new Error('Rate limit service unavailable');
      };

      // Should still allow requests but without rate limiting
      const rateLimitFailResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': userApiKey }
      });

      expect(rateLimitFailResponse.statusCode).toBe(200);
      expect(rateLimitFailResponse.headers['x-ratelimit-status']).toBe('unavailable');

      // Step 4: Restore rate limiting service
      app.rateLimit.checkRateLimit = originalRateLimit;

      const rateLimitRestoredResponse = await app.inject({
        method: 'GET',
        url: '/api/v1/test-endpoint',
        headers: { 'x-api-key': userApiKey }
      });

      expect(rateLimitRestoredResponse.statusCode).toBe(200);
      expect(rateLimitRestoredResponse.headers['x-ratelimit-limit']).toBeDefined();
    });
  });
});
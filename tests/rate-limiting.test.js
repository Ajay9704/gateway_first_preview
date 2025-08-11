const { test } = require('tap');
const { build } = require('./helper');

test('Rate Limiting Plugin Tests', async (t) => {
  const app = await build(t);

  t.test('API Key Rate Limiting', async (t) => {
    // Create test API key with low rate limit
    const testKey = 'test_rate_limit_key_123';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Test Rate Limit Key', 1, 1, 2, true)
    `, [testKeyHash]);

    // First request should succeed
    const response1 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response1.statusCode, 200, 'First request should succeed');
    t.ok(response1.headers['x-ratelimit-limit'], 'Should have rate limit header');
    t.ok(response1.headers['x-ratelimit-remaining'], 'Should have remaining header');

    // Second request should succeed
    const response2 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response2.statusCode, 200, 'Second request should succeed');

    // Third request should be rate limited
    const response3 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response3.statusCode, 429, 'Third request should be rate limited');
    t.equal(response3.json().error, 'Too Many Requests', 'Should return rate limit error');
    t.equal(response3.json().code, 'RATE_LIMIT_EXCEEDED', 'Should have correct error code');
    t.ok(response3.json().details.retryAfter, 'Should include retry after');
  });

  t.test('Dynamic Rate Limiting Based on Roles', async (t) => {
    // Create admin API key
    const adminKey = 'test_admin_key_456';
    const adminKeyHash = require('crypto').createHash('sha256').update(adminKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, roles, is_active)
      VALUES ($1, 'Admin Test Key', 1, 1, 100, '["admin"]', true)
    `, [adminKeyHash]);

    // Admin should get higher rate limit (5x multiplier)
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': adminKey
      }
    });

    t.equal(response.statusCode, 200, 'Admin request should succeed');
    t.equal(response.headers['x-ratelimit-limit'], '500', 'Admin should get 5x rate limit');
  });

  t.test('Per-Endpoint Rate Limiting', async (t) => {
    const testKey = 'test_endpoint_key_789';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Endpoint Test Key', 1, 1, 1000, true)
    `, [testKeyHash]);

    // Set up endpoint-specific rate limit
    await app.db.query(`
      INSERT INTO endpoint_rate_limits (tenant_id, endpoint_pattern, method, rate_limit, is_active)
      VALUES (1, '/api/v1/secure-data', 'GET', 1, true)
    `);

    // First request should succeed
    const response1 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response1.statusCode, 200, 'First request should succeed');

    // Second request should be rate limited by endpoint limit
    const response2 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response2.statusCode, 429, 'Second request should be rate limited');
    t.equal(response2.json().code, 'RATE_LIMIT_EXCEEDED', 'Should be rate limited by endpoint');
  });

  t.test('Tenant Rate Limiting', async (t) => {
    // Set low tenant rate limit
    await app.db.query(`
      UPDATE tenants SET rate_limit_per_minute = 2 WHERE id = 1
    `);

    const testKey = 'test_tenant_key_101';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Tenant Test Key', 1, 1, 1000, true)
    `, [testKeyHash]);

    // Make requests up to tenant limit
    for (let i = 0; i < 2; i++) {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/secure-data',
        headers: {
          'x-api-key': testKey
        }
      });
      t.equal(response.statusCode, 200, `Request ${i + 1} should succeed`);
    }

    // Next request should be tenant rate limited
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response.statusCode, 429, 'Should be tenant rate limited');
    t.ok(response.headers['x-tenant-ratelimit-limit'], 'Should have tenant rate limit header');
  });

  t.test('IP Rate Limiting', async (t) => {
    // Test IP rate limiting on public endpoint
    const requests = [];
    
    // Make multiple requests from same IP
    for (let i = 0; i < 5; i++) {
      requests.push(app.inject({
        method: 'GET',
        url: '/api/v1/hello',
        headers: {
          'x-forwarded-for': '192.168.1.100'
        }
      }));
    }

    const responses = await Promise.all(requests);
    
    // Some requests should succeed, some should be rate limited
    const successCount = responses.filter(r => r.statusCode === 200).length;
    const rateLimitedCount = responses.filter(r => r.statusCode === 429).length;
    
    t.ok(successCount > 0, 'Some requests should succeed');
    t.ok(rateLimitedCount > 0, 'Some requests should be rate limited');
    
    // Check rate limited response
    const rateLimitedResponse = responses.find(r => r.statusCode === 429);
    if (rateLimitedResponse) {
      t.equal(rateLimitedResponse.json().code, 'IP_RATE_LIMIT_EXCEEDED', 'Should have IP rate limit error');
      t.ok(rateLimitedResponse.headers['x-ip-ratelimit-limit'], 'Should have IP rate limit header');
    }
  });

  t.test('Quota Management', async (t) => {
    // Set up daily quota for tenant
    await app.db.query(`
      INSERT INTO quota_policies (tenant_id, name, quota_type, period_type, quota_limit, scope)
      VALUES (1, 'Test Daily Quota', 'requests', 'daily', 5, 'tenant')
    `);

    const testKey = 'test_quota_key_202';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Quota Test Key', 1, 1, 1000, true)
    `, [testKeyHash]);

    // Make requests up to quota limit
    for (let i = 0; i < 5; i++) {
      const response = await app.inject({
        method: 'GET',
        url: '/api/v1/secure-data',
        headers: {
          'x-api-key': testKey
        }
      });
      t.equal(response.statusCode, 200, `Quota request ${i + 1} should succeed`);
    }

    // Next request should exceed quota
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: {
        'x-api-key': testKey
      }
    });

    t.equal(response.statusCode, 429, 'Should exceed quota');
    t.equal(response.json().code, 'QUOTA_EXCEEDED', 'Should have quota exceeded error');
    t.equal(response.json().details.quotaType, 'daily', 'Should specify quota type');
  });

  t.test('Rate Limit Analytics', async (t) => {
    const testKey = 'test_analytics_key_303';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Analytics Test Key', 1, 1, 2, true)
    `, [testKeyHash]);

    // Make requests to generate analytics data
    await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    // This should be rate limited
    await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    // Check that analytics were recorded
    const analyticsResult = await app.db.query(`
      SELECT * FROM rate_limit_events 
      WHERE tenant_id = 1 AND event_type = 'limit_exceeded'
    `);

    t.ok(analyticsResult.rows.length > 0, 'Should record rate limit events');
    
    const event = analyticsResult.rows[0];
    t.equal(event.event_type, 'limit_exceeded', 'Should record correct event type');
    t.ok(event.endpoint, 'Should record endpoint');
    t.ok(event.method, 'Should record method');
    t.ok(event.limit_value, 'Should record limit value');
    t.ok(event.current_usage, 'Should record current usage');
  });

  t.test('Sliding Window Algorithm', async (t) => {
    // Test that sliding window properly handles time-based limits
    const testKey = 'test_sliding_key_404';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Sliding Window Test Key', 1, 1, 3, true)
    `, [testKeyHash]);

    // Make 3 requests quickly
    const responses1 = await Promise.all([
      app.inject({
        method: 'GET',
        url: '/api/v1/secure-data',
        headers: { 'x-api-key': testKey }
      }),
      app.inject({
        method: 'GET',
        url: '/api/v1/secure-data',
        headers: { 'x-api-key': testKey }
      }),
      app.inject({
        method: 'GET',
        url: '/api/v1/secure-data',
        headers: { 'x-api-key': testKey }
      })
    ]);

    t.equal(responses1.filter(r => r.statusCode === 200).length, 3, 'All 3 requests should succeed');

    // 4th request should be rate limited
    const response4 = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    t.equal(response4.statusCode, 429, '4th request should be rate limited');
    t.equal(response4.json().details.policy, 'sliding-window-advanced', 'Should use sliding window policy');
  });

  t.test('Rate Limit Headers', async (t) => {
    const testKey = 'test_headers_key_505';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Headers Test Key', 1, 1, 100, true)
    `, [testKeyHash]);

    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    t.equal(response.statusCode, 200, 'Request should succeed');
    
    // Check required rate limit headers
    t.ok(response.headers['x-ratelimit-limit'], 'Should have X-RateLimit-Limit header');
    t.ok(response.headers['x-ratelimit-remaining'], 'Should have X-RateLimit-Remaining header');
    t.ok(response.headers['x-ratelimit-reset'], 'Should have X-RateLimit-Reset header');
    t.ok(response.headers['x-ratelimit-window'], 'Should have X-RateLimit-Window header');
    t.ok(response.headers['x-ratelimit-policy'], 'Should have X-RateLimit-Policy header');
    
    // Validate header values
    t.equal(response.headers['x-ratelimit-limit'], '100', 'Limit header should match API key limit');
    t.equal(response.headers['x-ratelimit-window'], '60', 'Window should be 60 seconds');
    t.match(response.headers['x-ratelimit-policy'], /sliding-window/, 'Should indicate sliding window policy');
  });

  t.test('Error Response Format', async (t) => {
    const testKey = 'test_error_key_606';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Error Test Key', 1, 1, 1, true)
    `, [testKeyHash]);

    // First request succeeds
    await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    // Second request should be rate limited
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    t.equal(response.statusCode, 429, 'Should be rate limited');
    
    const body = response.json();
    
    // Check error response structure
    t.equal(body.error, 'Too Many Requests', 'Should have correct error message');
    t.equal(body.code, 'RATE_LIMIT_EXCEEDED', 'Should have correct error code');
    t.ok(body.details, 'Should have details object');
    t.ok(body.documentation, 'Should have documentation URL');
    
    // Check details structure
    t.ok(body.details.limit, 'Should have limit in details');
    t.ok(body.details.current, 'Should have current usage in details');
    t.ok(body.details.resetTime, 'Should have reset time in details');
    t.ok(body.details.retryAfter, 'Should have retry after in details');
    t.ok(body.details.policy, 'Should have policy in details');
  });

  t.test('Redis Failure Handling', async (t) => {
    // Simulate Redis failure by temporarily breaking the connection
    const originalRedis = app.redis;
    app.redis = {
      zremrangebyscore: () => { throw new Error('Redis connection failed'); },
      zcard: () => { throw new Error('Redis connection failed'); },
      zadd: () => { throw new Error('Redis connection failed'); },
      expire: () => { throw new Error('Redis connection failed'); }
    };

    const testKey = 'test_redis_fail_key_707';
    const testKeyHash = require('crypto').createHash('sha256').update(testKey).digest('hex');
    
    await app.db.query(`
      INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
      VALUES ($1, 'Redis Fail Test Key', 1, 1, 100, true)
    `, [testKeyHash]);

    // Request should still succeed (fail open)
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/secure-data',
      headers: { 'x-api-key': testKey }
    });

    t.equal(response.statusCode, 200, 'Should fail open when Redis is down');
    
    // Restore Redis connection
    app.redis = originalRedis;
  });
});

test('Rate Limiting Utilities Tests', async (t) => {
  const app = await build(t);

  t.test('Dynamic Rate Limit Calculation', async (t) => {
    // Test role-based multipliers
    const baseLimit = 100;
    
    const adminLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['admin'], 'production');
    t.equal(adminLimit, 500, 'Admin should get 5x multiplier');
    
    const userLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['user'], 'production');
    t.equal(userLimit, 100, 'User should get 1x multiplier');
    
    const devLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['developer'], 'staging');
    t.equal(devLimit, 100, 'Developer in staging should get 2x * 0.5x = 1x');
  });

  t.test('Adaptive IP Limiting', async (t) => {
    const goodIP = '192.168.1.100';
    const suspiciousIP = '192.168.1.200';
    
    // Set up IP behavior data
    await app.redis.set(`ip_behavior:${suspiciousIP}`, JSON.stringify({
      successRate: 0.3,
      avgResponseTime: 500,
      suspiciousActivity: true
    }));

    const goodIPLimit = await app.rateLimit.getAdaptiveIPLimit(goodIP);
    const suspiciousIPLimit = await app.rateLimit.getAdaptiveIPLimit(suspiciousIP);
    
    t.ok(goodIPLimit >= 100, 'Good IP should get normal or higher limit');
    t.ok(suspiciousIPLimit <= 30, 'Suspicious IP should get heavily restricted limit');
  });

  t.test('Rate Limit Analytics Recording', async (t) => {
    const tenantId = 1;
    const keyId = 1;
    
    await app.rateLimit.recordRateLimitEvent(keyId, tenantId, {
      endpoint: '/test',
      method: 'GET',
      limit: 100,
      current: 101,
      exceeded: true,
      policy: 'sliding-window'
    });

    // Check analytics were recorded
    const analytics = await app.rateLimit.getRateLimitAnalytics(tenantId, '1h');
    
    t.ok(analytics.totalEvents > 0, 'Should record analytics events');
    t.ok(analytics.exceededEvents > 0, 'Should record exceeded events');
    t.ok(analytics.topEndpoints['GET /test'], 'Should track endpoint usage');
  });

  t.test('Quota Usage Tracking', async (t) => {
    const tenantId = 1;
    
    // Set up quota policy
    await app.db.query(`
      INSERT INTO quota_policies (tenant_id, name, quota_type, period_type, quota_limit, scope)
      VALUES ($1, 'Test Hourly Quota', 'requests', 'hourly', 10, 'tenant')
    `, [tenantId]);

    // Check initial quota
    const initialQuota = await app.rateLimit.checkTenantQuota(tenantId);
    t.ok(initialQuota.allowed, 'Initial quota check should allow requests');
    t.ok(initialQuota.remaining > 0, 'Should have remaining quota');

    // Simulate quota usage
    for (let i = 0; i < 5; i++) {
      await app.db.incrementQuotaUsage(tenantId, null, null, 1);
    }

    const updatedQuota = await app.rateLimit.checkTenantQuota(tenantId);
    t.ok(updatedQuota.allowed, 'Should still allow requests under limit');
    t.ok(updatedQuota.remaining < initialQuota.remaining, 'Remaining should decrease');
  });
});
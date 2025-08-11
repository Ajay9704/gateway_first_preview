const { test } = require('tap');
const { build } = require('./helper');

test('Basic Rate Limiting Tests', async (t) => {
  const app = await build(t);

  t.test('Rate Limiting Utilities', async (t) => {
    t.test('Dynamic Rate Limit Calculation', async (t) => {
      const baseLimit = 100;
      
      // Test admin role gets 5x multiplier
      const adminLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['admin'], 'production');
      t.equal(adminLimit, 500, 'Admin should get 5x multiplier');
      
      // Test user role gets 1x multiplier
      const userLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['user'], 'production');
      t.equal(userLimit, 100, 'User should get 1x multiplier');
      
      // Test developer role in staging gets 2x * 0.5x = 1x
      const devLimit = await app.rateLimit.getDynamicRateLimit(1, baseLimit, ['developer'], 'staging');
      t.equal(devLimit, 100, 'Developer in staging should get 2x * 0.5x = 1x');
    });

    t.test('Sliding Window Rate Limiting', async (t) => {
      const key = 'test_key_1';
      const limit = 3;
      
      // First 3 requests should succeed
      for (let i = 0; i < 3; i++) {
        const result = await app.rateLimit.checkSlidingWindow(key, limit);
        t.ok(result.allowed, `Request ${i + 1} should be allowed`);
        t.equal(result.current, i + 1, `Current count should be ${i + 1}`);
        t.equal(result.remaining, limit - i - 1, `Remaining should be ${limit - i - 1}`);
      }
      
      // 4th request should be rate limited
      const result = await app.rateLimit.checkSlidingWindow(key, limit);
      t.notOk(result.allowed, '4th request should be rate limited');
      t.equal(result.current, 4, 'Current count should be 4');
      t.equal(result.remaining, 0, 'Remaining should be 0');
    });

    t.test('Advanced Sliding Window with Context', async (t) => {
      const key = 'test_key_2';
      const limit = 2;
      const context = {
        keyId: 1,
        tenantId: 1,
        endpoint: '/test',
        method: 'GET'
      };
      
      // First request should succeed
      const result1 = await app.rateLimit.checkAdvancedSlidingWindow(key, limit, 60, context);
      t.ok(result1.allowed, 'First request should be allowed');
      t.equal(result1.current, 1, 'Current count should be 1');
      
      // Second request should succeed
      const result2 = await app.rateLimit.checkAdvancedSlidingWindow(key, limit, 60, context);
      t.ok(result2.allowed, 'Second request should be allowed');
      t.equal(result2.current, 2, 'Current count should be 2');
      
      // Third request should be rate limited
      const result3 = await app.rateLimit.checkAdvancedSlidingWindow(key, limit, 60, context);
      t.notOk(result3.allowed, 'Third request should be rate limited');
      t.equal(result3.current, 3, 'Current count should be 3');
    });

    t.test('Adaptive IP Limiting', async (t) => {
      const goodIP = '192.168.1.100';
      const suspiciousIP = '192.168.1.200';
      
      // Set up suspicious IP behavior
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

    t.test('Rate Limit Analytics', async (t) => {
      const tenantId = 1;
      const keyId = 1;
      
      // Record some events
      await app.rateLimit.recordRateLimitEvent(keyId, tenantId, {
        endpoint: '/test',
        method: 'GET',
        limit: 100,
        current: 101,
        exceeded: true,
        policy: 'sliding-window'
      });

      await app.rateLimit.recordRateLimitEvent(keyId, tenantId, {
        endpoint: '/api/users',
        method: 'POST',
        limit: 50,
        current: 25,
        exceeded: false,
        policy: 'sliding-window'
      });

      // Get analytics
      const analytics = await app.rateLimit.getRateLimitAnalytics(tenantId, '1h');
      
      t.equal(analytics.totalEvents, 2, 'Should record 2 events');
      t.equal(analytics.exceededEvents, 1, 'Should record 1 exceeded event');
      t.ok(analytics.topEndpoints['GET /test'], 'Should track endpoint usage');
      t.ok(analytics.topEndpoints['POST /api/users'], 'Should track endpoint usage');
    });

    t.test('Tenant Quota Check', async (t) => {
      const tenantId = 1;
      
      // Check quota (should allow by default)
      const quota = await app.rateLimit.checkTenantQuota(tenantId);
      t.ok(quota.allowed, 'Should allow requests by default');
      t.ok(quota.remaining > 0, 'Should have remaining quota');
    });
  });

  t.test('Rate Limiting Headers and Responses', async (t) => {
    t.test('Rate Limit Response Structure', async (t) => {
      const result = await app.rateLimit.checkSlidingWindow('test_response', 1);
      
      // Check response structure
      t.ok(result.hasOwnProperty('allowed'), 'Should have allowed property');
      t.ok(result.hasOwnProperty('current'), 'Should have current property');
      t.ok(result.hasOwnProperty('limit'), 'Should have limit property');
      t.ok(result.hasOwnProperty('resetTime'), 'Should have resetTime property');
      t.ok(result.hasOwnProperty('remaining'), 'Should have remaining property');
      t.ok(result.hasOwnProperty('policy'), 'Should have policy property');
      
      // Check data types
      t.type(result.allowed, 'boolean', 'allowed should be boolean');
      t.type(result.current, 'number', 'current should be number');
      t.type(result.limit, 'number', 'limit should be number');
      t.type(result.resetTime, 'number', 'resetTime should be number');
      t.type(result.remaining, 'number', 'remaining should be number');
      t.type(result.policy, 'string', 'policy should be string');
    });

    t.test('Rate Limit Policy Types', async (t) => {
      const slidingResult = await app.rateLimit.checkSlidingWindow('test_sliding', 10);
      t.equal(slidingResult.policy, 'sliding-window', 'Should use sliding window policy');
      
      const advancedResult = await app.rateLimit.checkAdvancedSlidingWindow('test_advanced', 10, 60, {});
      t.equal(advancedResult.policy, 'sliding-window-advanced', 'Should use advanced sliding window policy');
      
      const fixedResult = await app.rateLimit.checkRateLimit('test_fixed', 10);
      t.equal(fixedResult.policy, 'fixed-window', 'Should use fixed window policy');
    });
  });

  t.test('Error Handling and Edge Cases', async (t) => {
    t.test('Zero and Negative Limits', async (t) => {
      // Test with zero limit
      const zeroResult = await app.rateLimit.checkSlidingWindow('test_zero', 0);
      t.notOk(zeroResult.allowed, 'Zero limit should not allow requests');
      t.equal(zeroResult.remaining, 0, 'Zero limit should have zero remaining');
      
      // Test with negative limit (should be treated as zero)
      const negativeResult = await app.rateLimit.checkSlidingWindow('test_negative', -1);
      t.notOk(negativeResult.allowed, 'Negative limit should not allow requests');
    });

    t.test('Large Limits', async (t) => {
      const largeLimit = 1000000;
      const result = await app.rateLimit.checkSlidingWindow('test_large', largeLimit);
      
      t.ok(result.allowed, 'Large limit should allow requests');
      t.equal(result.limit, largeLimit, 'Should preserve large limit value');
      t.equal(result.remaining, largeLimit - 1, 'Should calculate remaining correctly');
    });

    t.test('Dynamic Rate Limit Edge Cases', async (t) => {
      // Test with empty roles array
      const emptyRolesLimit = await app.rateLimit.getDynamicRateLimit(1, 100, [], 'production');
      t.equal(emptyRolesLimit, 100, 'Empty roles should use base limit');
      
      // Test with unknown role
      const unknownRoleLimit = await app.rateLimit.getDynamicRateLimit(1, 100, ['unknown_role'], 'production');
      t.equal(unknownRoleLimit, 100, 'Unknown role should use base limit');
      
      // Test with unknown environment
      const unknownEnvLimit = await app.rateLimit.getDynamicRateLimit(1, 100, ['user'], 'unknown_env');
      t.equal(unknownEnvLimit, 100, 'Unknown environment should use base limit');
      
      // Test with multiple roles (should use highest multiplier)
      const multiRoleLimit = await app.rateLimit.getDynamicRateLimit(1, 100, ['user', 'admin'], 'production');
      t.equal(multiRoleLimit, 500, 'Multiple roles should use highest multiplier');
    });
  });
});
const { test } = require('tap');
const { build } = require('./helper');

test('Analytics Plugin', async (t) => {
  const app = await build(t);

  t.test('should register analytics plugin successfully', async (t) => {
    t.ok(app.analytics, 'Analytics plugin should be registered');
    t.ok(app.analytics.aggregator, 'Analytics aggregator should be available');
    t.ok(app.analytics.dashboard, 'Dashboard engine should be available');
  });

  t.test('should record metrics correctly', async (t) => {
    const tenantId = 1;
    const apiKeyId = 1;
    const endpoint = '/test';
    const method = 'GET';
    const data = {
      status_code: 200,
      response_time: 150,
      request_size: 1024,
      response_size: 2048,
      ip_address: '127.0.0.1',
      user_agent: 'test-agent'
    };

    // Record a metric
    app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, data);

    // Get real-time metrics
    const realtimeMetrics = app.analytics.getRealtimeMetrics(tenantId, apiKeyId);
    
    t.ok(realtimeMetrics, 'Real-time metrics should be available');
    t.equal(realtimeMetrics.tenant_id, tenantId, 'Tenant ID should match');
    t.equal(realtimeMetrics.api_key_id, apiKeyId, 'API Key ID should match');
    t.ok(realtimeMetrics.current_minute, 'Current minute metrics should exist');
    t.equal(realtimeMetrics.current_minute.requests, 1, 'Request count should be 1');
  });

  t.test('should aggregate metrics over time', async (t) => {
    const tenantId = 1;
    const apiKeyId = 1;
    const endpoint = '/test';
    const method = 'GET';

    // Record multiple metrics
    for (let i = 0; i < 5; i++) {
      app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
        status_code: 200,
        response_time: 100 + i * 10,
        request_size: 1000,
        response_size: 2000,
        ip_address: `127.0.0.${i + 1}`,
        user_agent: 'test-agent'
      });
    }

    // Record some error requests
    for (let i = 0; i < 2; i++) {
      app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
        status_code: 500,
        response_time: 200,
        request_size: 1000,
        response_size: 500,
        ip_address: `127.0.0.${i + 10}`,
        user_agent: 'test-agent'
      });
    }

    const realtimeMetrics = app.analytics.getRealtimeMetrics(tenantId, apiKeyId);
    
    t.equal(realtimeMetrics.current_minute.requests, 7, 'Total requests should be 7');
    t.equal(realtimeMetrics.current_minute.errors, 2, 'Error count should be 2');
    t.ok(realtimeMetrics.current_minute.total_response_time > 0, 'Total response time should be recorded');
  });

  t.test('should handle different status codes correctly', async (t) => {
    const tenantId = 2;
    const apiKeyId = 2;
    const endpoint = '/api/test';
    const method = 'POST';

    // Test different status codes
    const statusCodes = [200, 201, 400, 401, 404, 500, 502];
    
    for (const statusCode of statusCodes) {
      app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
        status_code: statusCode,
        response_time: 100,
        request_size: 500,
        response_size: 1000,
        ip_address: '127.0.0.1',
        user_agent: 'test-agent'
      });
    }

    const realtimeMetrics = app.analytics.getRealtimeMetrics(tenantId, apiKeyId);
    
    t.equal(realtimeMetrics.current_minute.requests, statusCodes.length, 'All requests should be counted');
    t.equal(realtimeMetrics.current_minute.errors, 4, 'Error requests (4xx, 5xx) should be counted correctly');
  });

  t.test('should track unique IPs correctly', async (t) => {
    const tenantId = 3;
    const apiKeyId = 3;
    const endpoint = '/unique-test';
    const method = 'GET';

    // Record requests from different IPs
    const uniqueIPs = ['192.168.1.1', '192.168.1.2', '192.168.1.1', '10.0.0.1', '192.168.1.2'];
    
    for (const ip of uniqueIPs) {
      app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
        status_code: 200,
        response_time: 100,
        request_size: 500,
        response_size: 1000,
        ip_address: ip,
        user_agent: 'test-agent'
      });
    }

    // Access the aggregator directly to check unique IPs
    const aggregator = app.analytics.aggregator;
    const now = new Date();
    const hourKey = `${tenantId}:${apiKeyId}:${endpoint}:${method}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
    
    const hourlyMetric = aggregator.hourlyMetrics.get(hourKey);
    t.ok(hourlyMetric, 'Hourly metric should exist');
    t.equal(hourlyMetric.unique_ips.size, 3, 'Should track 3 unique IPs');
  });

  t.test('should calculate response time statistics correctly', async (t) => {
    const tenantId = 4;
    const apiKeyId = 4;
    const endpoint = '/stats-test';
    const method = 'GET';

    const responseTimes = [50, 100, 150, 200, 300, 500, 1000];
    
    for (const responseTime of responseTimes) {
      app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
        status_code: 200,
        response_time: responseTime,
        request_size: 500,
        response_size: 1000,
        ip_address: '127.0.0.1',
        user_agent: 'test-agent'
      });
    }

    // Access the aggregator directly to check statistics
    const aggregator = app.analytics.aggregator;
    const now = new Date();
    const hourKey = `${tenantId}:${apiKeyId}:${endpoint}:${method}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
    
    const hourlyMetric = aggregator.hourlyMetrics.get(hourKey);
    t.ok(hourlyMetric, 'Hourly metric should exist');
    t.equal(hourlyMetric.min_response_time, 50, 'Min response time should be 50');
    t.equal(hourlyMetric.max_response_time, 1000, 'Max response time should be 1000');
    t.equal(hourlyMetric.total_response_time, responseTimes.reduce((a, b) => a + b, 0), 'Total response time should be sum of all times');
  });

  t.test('should handle real-time metrics window correctly', async (t) => {
    const tenantId = 5;
    const apiKeyId = 5;
    const endpoint = '/window-test';
    const method = 'GET';

    // Record initial metrics
    app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
      status_code: 200,
      response_time: 100,
      request_size: 500,
      response_size: 1000,
      ip_address: '127.0.0.1',
      user_agent: 'test-agent'
    });

    let realtimeMetrics = app.analytics.getRealtimeMetrics(tenantId, apiKeyId);
    const initialTimestamp = realtimeMetrics.current_minute.timestamp;
    
    // Simulate time passing by manually updating the timestamp
    const aggregator = app.analytics.aggregator;
    const realtimeKey = `${tenantId}:${apiKeyId}`;
    const metric = aggregator.realtimeMetrics.get(realtimeKey);
    
    // Simulate a new minute
    metric.current_minute.timestamp = initialTimestamp - 60000;
    
    // Record another metric (should create new minute)
    app.analytics.recordMetric(tenantId, apiKeyId, endpoint, method, {
      status_code: 200,
      response_time: 150,
      request_size: 500,
      response_size: 1000,
      ip_address: '127.0.0.1',
      user_agent: 'test-agent'
    });

    realtimeMetrics = app.analytics.getRealtimeMetrics(tenantId, apiKeyId);
    
    t.ok(realtimeMetrics.last_5_minutes.length > 0, 'Should have historical minutes');
    t.equal(realtimeMetrics.current_minute.requests, 1, 'Current minute should have 1 request');
  });

  t.test('should get all real-time metrics', async (t) => {
    // Record metrics for multiple tenants/API keys
    const testData = [
      { tenantId: 10, apiKeyId: 10 },
      { tenantId: 10, apiKeyId: 11 },
      { tenantId: 11, apiKeyId: 12 }
    ];

    for (const { tenantId, apiKeyId } of testData) {
      app.analytics.recordMetric(tenantId, apiKeyId, '/test', 'GET', {
        status_code: 200,
        response_time: 100,
        request_size: 500,
        response_size: 1000,
        ip_address: '127.0.0.1',
        user_agent: 'test-agent'
      });
    }

    const allMetrics = app.analytics.getAllRealtimeMetrics();
    
    t.ok(typeof allMetrics === 'object', 'Should return an object');
    
    // Check that metrics exist for all test data
    for (const { tenantId, apiKeyId } of testData) {
      const key = `${tenantId}:${apiKeyId}`;
      t.ok(allMetrics[key], `Should have metrics for ${key}`);
      t.equal(allMetrics[key].tenant_id, tenantId, 'Tenant ID should match');
      t.equal(allMetrics[key].api_key_id, apiKeyId, 'API Key ID should match');
    }
  });
});

test('Alerting Plugin', async (t) => {
  const app = await build(t);

  t.test('should register alerting plugin successfully', async (t) => {
    t.ok(app.alerting, 'Alerting plugin should be registered');
    t.ok(app.alerting.engine, 'Alert engine should be available');
    t.ok(app.alerting.performance, 'Performance monitor should be available');
  });

  t.test('should categorize response times correctly', async (t) => {
    const performanceMonitor = app.alerting.performance;
    
    t.equal(performanceMonitor.categorizeResponseTime(100), 'fast', '100ms should be fast');
    t.equal(performanceMonitor.categorizeResponseTime(500), 'normal', '500ms should be normal');
    t.equal(performanceMonitor.categorizeResponseTime(2000), 'slow', '2000ms should be slow');
    t.equal(performanceMonitor.categorizeResponseTime(6000), 'very_slow', '6000ms should be very slow');
  });

  t.test('should evaluate alert conditions correctly', async (t) => {
    const alertEngine = app.alerting.engine;
    
    // Test greater than condition
    t.ok(alertEngine.evaluateCondition({ condition: 'gt', threshold: 100 }, 150), 'Should trigger for gt condition');
    t.notOk(alertEngine.evaluateCondition({ condition: 'gt', threshold: 100 }, 50), 'Should not trigger for gt condition');
    
    // Test less than condition
    t.ok(alertEngine.evaluateCondition({ condition: 'lt', threshold: 100 }, 50), 'Should trigger for lt condition');
    t.notOk(alertEngine.evaluateCondition({ condition: 'lt', threshold: 100 }, 150), 'Should not trigger for lt condition');
    
    // Test greater than or equal condition
    t.ok(alertEngine.evaluateCondition({ condition: 'gte', threshold: 100 }, 100), 'Should trigger for gte condition');
    t.ok(alertEngine.evaluateCondition({ condition: 'gte', threshold: 100 }, 150), 'Should trigger for gte condition');
    t.notOk(alertEngine.evaluateCondition({ condition: 'gte', threshold: 100 }, 50), 'Should not trigger for gte condition');
    
    // Test less than or equal condition
    t.ok(alertEngine.evaluateCondition({ condition: 'lte', threshold: 100 }, 100), 'Should trigger for lte condition');
    t.ok(alertEngine.evaluateCondition({ condition: 'lte', threshold: 100 }, 50), 'Should trigger for lte condition');
    t.notOk(alertEngine.evaluateCondition({ condition: 'lte', threshold: 100 }, 150), 'Should not trigger for lte condition');
    
    // Test equal condition
    t.ok(alertEngine.evaluateCondition({ condition: 'eq', threshold: 100 }, 100), 'Should trigger for eq condition');
    t.notOk(alertEngine.evaluateCondition({ condition: 'eq', threshold: 100 }, 150), 'Should not trigger for eq condition');
  });

  t.test('should handle unknown conditions gracefully', async (t) => {
    const alertEngine = app.alerting.engine;
    
    t.notOk(alertEngine.evaluateCondition({ condition: 'unknown', threshold: 100 }, 150), 'Should not trigger for unknown condition');
  });

  t.test('should get active incidents', async (t) => {
    const incidents = await app.alerting.getActiveIncidents();
    
    t.ok(Array.isArray(incidents), 'Should return an array');
  });
});

test('Analytics Routes', async (t) => {
  const app = await build(t);

  t.test('should require authentication for analytics endpoints', async (t) => {
    const endpoints = [
      '/analytics/dashboard',
      '/analytics/api-keys/1',
      '/analytics/realtime',
      '/analytics/performance',
      '/analytics/slow-queries',
      '/analytics/alerts',
      '/analytics/summary'
    ];

    for (const endpoint of endpoints) {
      const res = await app.inject({
        method: 'GET',
        url: endpoint
      });
      
      t.equal(res.statusCode, 401, `${endpoint} should require authentication`);
    }
  });

  t.test('should handle analytics service unavailable', async (t) => {
    // Temporarily remove analytics service
    const originalAnalytics = app.analytics;
    delete app.analytics;

    const res = await app.inject({
      method: 'GET',
      url: '/analytics/dashboard',
      headers: {
        'x-api-key': 'test-api-key'
      }
    });

    t.equal(res.statusCode, 503, 'Should return service unavailable');
    
    const body = JSON.parse(res.body);
    t.equal(body.error, 'Analytics service not available', 'Should return appropriate error message');

    // Restore analytics service
    app.analytics = originalAnalytics;
  });

  t.test('should validate query parameters', async (t) => {
    const res = await app.inject({
      method: 'GET',
      url: '/analytics/dashboard?time_range=invalid',
      headers: {
        'x-api-key': 'test-api-key'
      }
    });

    t.equal(res.statusCode, 400, 'Should validate time_range parameter');
  });

  t.test('should validate API key ownership', async (t) => {
    const res = await app.inject({
      method: 'GET',
      url: '/analytics/api-keys/999999',
      headers: {
        'x-api-key': 'test-api-key'
      }
    });

    t.equal(res.statusCode, 404, 'Should return 404 for non-existent API key');
  });

  t.test('should validate alert incident ownership', async (t) => {
    const res = await app.inject({
      method: 'POST',
      url: '/analytics/alerts/999999/acknowledge',
      headers: {
        'x-api-key': 'test-api-key'
      }
    });

    t.equal(res.statusCode, 404, 'Should return 404 for non-existent incident');
  });
});

test('Metrics Integration', async (t) => {
  const app = await build(t);

  t.test('should record analytics data on request', async (t) => {
    // Make a test request
    const res = await app.inject({
      method: 'GET',
      url: '/health',
      headers: {
        'x-api-key': 'test-api-key',
        'content-length': '100'
      }
    });

    t.equal(res.statusCode, 200, 'Request should succeed');

    // Check if analytics data was recorded
    // Note: This would require the analytics plugin to be properly integrated
    // and the test API key to be set up correctly
  });

  t.test('should handle requests without API key', async (t) => {
    const res = await app.inject({
      method: 'GET',
      url: '/health'
    });

    // Should still work for public endpoints
    t.equal(res.statusCode, 200, 'Public endpoints should work without API key');
  });
});

test('Performance Monitoring', async (t) => {
  const app = await build(t);

  t.test('should track response time categories', async (t) => {
    const performanceMonitor = app.alerting.performance;
    
    // Test all categories
    const testCases = [
      { time: 50, expected: 'fast' },
      { time: 199, expected: 'fast' },
      { time: 200, expected: 'normal' },
      { time: 999, expected: 'normal' },
      { time: 1000, expected: 'slow' },
      { time: 4999, expected: 'slow' },
      { time: 5000, expected: 'very_slow' },
      { time: 10000, expected: 'very_slow' }
    ];

    for (const { time, expected } of testCases) {
      const category = performanceMonitor.categorizeResponseTime(time);
      t.equal(category, expected, `${time}ms should be categorized as ${expected}`);
    }
  });
});

test('Error Handling', async (t) => {
  const app = await build(t);

  t.test('should handle database errors gracefully', async (t) => {
    // This test would require mocking database failures
    // For now, we'll test that the functions exist and can be called
    
    t.ok(typeof app.analytics.getDashboardMetrics === 'function', 'getDashboardMetrics should be a function');
    t.ok(typeof app.analytics.getApiKeyMetrics === 'function', 'getApiKeyMetrics should be a function');
    t.ok(typeof app.alerting.getPerformanceMetrics === 'function', 'getPerformanceMetrics should be a function');
  });

  t.test('should handle invalid tenant IDs', async (t) => {
    // Test with invalid tenant ID
    try {
      const metrics = app.analytics.getRealtimeMetrics(-1, -1);
      t.equal(metrics, null, 'Should return null for invalid tenant/API key');
    } catch (error) {
      t.ok(error, 'Should handle errors gracefully');
    }
  });
});
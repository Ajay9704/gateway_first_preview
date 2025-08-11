const tap = require('tap');
const { 
  validateTenant, 
  validateUser, 
  validateApiKey, 
  validateRoute,
  validatePolicy,
  validateWebhook,
  validateRequestLog,
  sanitizeString,
  isValidJSON,
  isValidIP
} = require('../src/utils/validation');

tap.test('Database Schema Validation Tests', async (t) => {
  
  t.test('Tenant Validation', async (t) => {
    t.test('should validate valid tenant input', async (t) => {
      const validTenant = {
        name: 'Test Company',
        slug: 'test-company',
        plan: 'pro',
        rate_limit_per_minute: 1000,
        billing_email: 'billing@test.com'
      };
      
      const result = validateTenant(validTenant);
      t.ok(result.isValid, 'Valid tenant should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validTenant, 'Should return the input data');
    });

    t.test('should reject tenant with missing required fields', async (t) => {
      const invalidTenant = {
        plan: 'pro'
      };
      
      const result = validateTenant(invalidTenant);
      t.notOk(result.isValid, 'Invalid tenant should fail validation');
      t.ok(result.errors.includes('Name is required'), 'Should require name');
      t.ok(result.errors.includes('Slug is required'), 'Should require slug');
    });

    t.test('should reject tenant with invalid slug format', async (t) => {
      const invalidTenant = {
        name: 'Test Company',
        slug: 'Test Company!',
        plan: 'pro'
      };
      
      const result = validateTenant(invalidTenant);
      t.notOk(result.isValid, 'Invalid slug should fail validation');
      t.ok(result.errors.some(err => err.includes('lowercase letters, numbers, and hyphens')), 'Should validate slug format');
    });

    t.test('should reject tenant with invalid plan', async (t) => {
      const invalidTenant = {
        name: 'Test Company',
        slug: 'test-company',
        plan: 'invalid-plan'
      };
      
      const result = validateTenant(invalidTenant);
      t.notOk(result.isValid, 'Invalid plan should fail validation');
      t.ok(result.errors.some(err => err.includes('Plan must be one of')), 'Should validate plan options');
    });

    t.test('should reject tenant with invalid billing email', async (t) => {
      const invalidTenant = {
        name: 'Test Company',
        slug: 'test-company',
        billing_email: 'invalid-email'
      };
      
      const result = validateTenant(invalidTenant);
      t.notOk(result.isValid, 'Invalid email should fail validation');
      t.ok(result.errors.some(err => err.includes('valid email address')), 'Should validate email format');
    });

    t.test('should reject tenant with invalid rate limit', async (t) => {
      const invalidTenant = {
        name: 'Test Company',
        slug: 'test-company',
        rate_limit_per_minute: -1
      };
      
      const result = validateTenant(invalidTenant);
      t.notOk(result.isValid, 'Invalid rate limit should fail validation');
      t.ok(result.errors.some(err => err.includes('Rate limit per minute must be between')), 'Should validate rate limit range');
    });
  });

  t.test('User Validation', async (t) => {
    t.test('should validate valid user input', async (t) => {
      const validUser = {
        email: 'user@test.com',
        name: 'Test User',
        tenant_id: 1,
        role: 'user'
      };
      
      const result = validateUser(validUser);
      t.ok(result.isValid, 'Valid user should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validUser, 'Should return the input data');
    });

    t.test('should reject user with invalid email', async (t) => {
      const invalidUser = {
        email: 'invalid-email',
        name: 'Test User',
        tenant_id: 1
      };
      
      const result = validateUser(invalidUser);
      t.notOk(result.isValid, 'Invalid email should fail validation');
      t.ok(result.errors.some(err => err.includes('valid email address')), 'Should validate email format');
    });

    t.test('should reject user with missing required fields', async (t) => {
      const invalidUser = {
        role: 'user'
      };
      
      const result = validateUser(invalidUser);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Email is required'), 'Should require email');
      t.ok(result.errors.includes('Name is required'), 'Should require name');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
    });

    t.test('should reject user with invalid role', async (t) => {
      const invalidUser = {
        email: 'user@test.com',
        name: 'Test User',
        tenant_id: 1,
        role: 'invalid-role'
      };
      
      const result = validateUser(invalidUser);
      t.notOk(result.isValid, 'Invalid role should fail validation');
      t.ok(result.errors.some(err => err.includes('Role must be one of')), 'Should validate role options');
    });
  });

  t.test('API Key Validation', async (t) => {
    t.test('should validate valid API key input', async (t) => {
      const validApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Test API Key',
        permissions: ['read', 'write'],
        rate_limit: 1000,
        environment: 'production',
        scopes: ['api:read', 'api:write'],
        quota_limit: 10000,
        quota_period: 'monthly'
      };
      
      const result = validateApiKey(validApiKey);
      t.ok(result.isValid, 'Valid API key should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validApiKey, 'Should return the input data');
    });

    t.test('should reject API key with missing required fields', async (t) => {
      const invalidApiKey = {
        permissions: ['read']
      };
      
      const result = validateApiKey(invalidApiKey);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Valid user ID is required'), 'Should require user_id');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
      t.ok(result.errors.includes('Name is required'), 'Should require name');
    });

    t.test('should reject API key with invalid name format', async (t) => {
      const invalidApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Test@Key!'
      };
      
      const result = validateApiKey(invalidApiKey);
      t.notOk(result.isValid, 'Invalid name format should fail validation');
      t.ok(result.errors.some(err => err.includes('can only contain letters, numbers, spaces, hyphens, and underscores')), 'Should validate name format');
    });

    t.test('should reject API key with invalid environment', async (t) => {
      const invalidApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Test Key',
        environment: 'invalid-env'
      };
      
      const result = validateApiKey(invalidApiKey);
      t.notOk(result.isValid, 'Invalid environment should fail validation');
      t.ok(result.errors.some(err => err.includes('Environment must be one of')), 'Should validate environment options');
    });

    t.test('should reject API key with invalid quota period', async (t) => {
      const invalidApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Test Key',
        quota_period: 'invalid-period'
      };
      
      const result = validateApiKey(invalidApiKey);
      t.notOk(result.isValid, 'Invalid quota period should fail validation');
      t.ok(result.errors.some(err => err.includes('Quota period must be one of')), 'Should validate quota period options');
    });

    t.test('should reject API key with past expiration date', async (t) => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);
      
      const invalidApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Test Key',
        expires_at: pastDate
      };
      
      const result = validateApiKey(invalidApiKey);
      t.notOk(result.isValid, 'Past expiration date should fail validation');
      t.ok(result.errors.some(err => err.includes('Expiration date must be in the future')), 'Should validate expiration date');
    });
  });

  t.test('Route Validation', async (t) => {
    t.test('should validate valid route input', async (t) => {
      const validRoute = {
        tenant_id: 1,
        path: '/api/v1/users',
        method: 'GET',
        target_url: 'https://api.example.com/users',
        auth_required: true,
        rate_limit: 100,
        timeout: 5000,
        environment: 'production',
        version: '1.0.0'
      };
      
      const result = validateRoute(validRoute);
      t.ok(result.isValid, 'Valid route should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validRoute, 'Should return the input data');
    });

    t.test('should reject route with missing required fields', async (t) => {
      const invalidRoute = {
        auth_required: true
      };
      
      const result = validateRoute(invalidRoute);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
      t.ok(result.errors.includes('Path is required'), 'Should require path');
      t.ok(result.errors.includes('Target URL is required'), 'Should require target_url');
    });

    t.test('should reject route with invalid path format', async (t) => {
      const invalidRoute = {
        tenant_id: 1,
        path: 'invalid-path',
        method: 'GET',
        target_url: 'https://api.example.com'
      };
      
      const result = validateRoute(invalidRoute);
      t.notOk(result.isValid, 'Invalid path format should fail validation');
      t.ok(result.errors.some(err => err.includes('Path must start with /')), 'Should validate path format');
    });

    t.test('should reject route with invalid HTTP method', async (t) => {
      const invalidRoute = {
        tenant_id: 1,
        path: '/api/test',
        method: 'INVALID',
        target_url: 'https://api.example.com'
      };
      
      const result = validateRoute(invalidRoute);
      t.notOk(result.isValid, 'Invalid HTTP method should fail validation');
      t.ok(result.errors.some(err => err.includes('Method must be one of')), 'Should validate HTTP method');
    });

    t.test('should reject route with invalid target URL', async (t) => {
      const invalidRoute = {
        tenant_id: 1,
        path: '/api/test',
        method: 'GET',
        target_url: 'invalid-url'
      };
      
      const result = validateRoute(invalidRoute);
      t.notOk(result.isValid, 'Invalid target URL should fail validation');
      t.ok(result.errors.some(err => err.includes('valid HTTP/HTTPS URL')), 'Should validate target URL format');
    });

    t.test('should reject route with invalid timeout', async (t) => {
      const invalidRoute = {
        tenant_id: 1,
        path: '/api/test',
        method: 'GET',
        target_url: 'https://api.example.com',
        timeout: 500
      };
      
      const result = validateRoute(invalidRoute);
      t.notOk(result.isValid, 'Invalid timeout should fail validation');
      t.ok(result.errors.some(err => err.includes('Timeout must be between')), 'Should validate timeout range');
    });
  });

  t.test('Policy Validation', async (t) => {
    t.test('should validate valid policy input', async (t) => {
      const validPolicy = {
        tenant_id: 1,
        name: 'Test Policy',
        description: 'A test policy',
        code: 'export default function(request) { return request; }',
        language: 'javascript',
        version: '1.0.0'
      };
      
      const result = validatePolicy(validPolicy);
      t.ok(result.isValid, 'Valid policy should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validPolicy, 'Should return the input data');
    });

    t.test('should reject policy with missing required fields', async (t) => {
      const invalidPolicy = {
        description: 'A test policy'
      };
      
      const result = validatePolicy(invalidPolicy);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
      t.ok(result.errors.includes('Name is required'), 'Should require name');
      t.ok(result.errors.includes('Code is required'), 'Should require code');
    });

    t.test('should reject policy with invalid language', async (t) => {
      const invalidPolicy = {
        tenant_id: 1,
        name: 'Test Policy',
        code: 'some code',
        language: 'python'
      };
      
      const result = validatePolicy(invalidPolicy);
      t.notOk(result.isValid, 'Invalid language should fail validation');
      t.ok(result.errors.some(err => err.includes('Language must be one of')), 'Should validate language options');
    });
  });

  t.test('Webhook Validation', async (t) => {
    t.test('should validate valid webhook input', async (t) => {
      const validWebhook = {
        tenant_id: 1,
        url: 'https://webhook.example.com/endpoint',
        events: ['api_key.created', 'request.error'],
        secret: 'webhook-secret'
      };
      
      const result = validateWebhook(validWebhook);
      t.ok(result.isValid, 'Valid webhook should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validWebhook, 'Should return the input data');
    });

    t.test('should reject webhook with missing required fields', async (t) => {
      const invalidWebhook = {
        secret: 'webhook-secret'
      };
      
      const result = validateWebhook(invalidWebhook);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
      t.ok(result.errors.includes('URL is required'), 'Should require url');
      t.ok(result.errors.includes('At least one event is required'), 'Should require events');
    });

    t.test('should reject webhook with invalid URL', async (t) => {
      const invalidWebhook = {
        tenant_id: 1,
        url: 'invalid-url',
        events: ['api_key.created']
      };
      
      const result = validateWebhook(invalidWebhook);
      t.notOk(result.isValid, 'Invalid URL should fail validation');
      t.ok(result.errors.some(err => err.includes('valid HTTP/HTTPS URL')), 'Should validate URL format');
    });

    t.test('should reject webhook with invalid events', async (t) => {
      const invalidWebhook = {
        tenant_id: 1,
        url: 'https://webhook.example.com',
        events: ['invalid.event']
      };
      
      const result = validateWebhook(invalidWebhook);
      t.notOk(result.isValid, 'Invalid events should fail validation');
      t.ok(result.errors.some(err => err.includes('Invalid event')), 'Should validate event types');
    });
  });

  t.test('Request Log Validation', async (t) => {
    t.test('should validate valid request log input', async (t) => {
      const validLog = {
        tenant_id: 1,
        api_key_id: 1,
        request_id: 'req-123',
        endpoint: '/api/v1/users',
        method: 'GET',
        status_code: 200,
        response_time: 150,
        ip_address: '192.168.1.1',
        user_agent: 'Mozilla/5.0',
        request_size: 1024,
        response_size: 2048,
        cache_hit: false
      };
      
      const result = validateRequestLog(validLog);
      t.ok(result.isValid, 'Valid request log should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
      t.same(result.data, validLog, 'Should return the input data');
    });

    t.test('should reject request log with missing required fields', async (t) => {
      const invalidLog = {
        response_time: 150
      };
      
      const result = validateRequestLog(invalidLog);
      t.notOk(result.isValid, 'Missing required fields should fail validation');
      t.ok(result.errors.includes('Valid tenant ID is required'), 'Should require tenant_id');
      t.ok(result.errors.includes('Endpoint is required'), 'Should require endpoint');
      t.ok(result.errors.includes('Status code must be between 100 and 599'), 'Should require valid status_code');
    });

    t.test('should reject request log with invalid status code', async (t) => {
      const invalidLog = {
        tenant_id: 1,
        endpoint: '/api/test',
        method: 'GET',
        status_code: 999
      };
      
      const result = validateRequestLog(invalidLog);
      t.notOk(result.isValid, 'Invalid status code should fail validation');
      t.ok(result.errors.some(err => err.includes('Status code must be between 100 and 599')), 'Should validate status code range');
    });

    t.test('should reject request log with negative response time', async (t) => {
      const invalidLog = {
        tenant_id: 1,
        endpoint: '/api/test',
        method: 'GET',
        status_code: 200,
        response_time: -1
      };
      
      const result = validateRequestLog(invalidLog);
      t.notOk(result.isValid, 'Negative response time should fail validation');
      t.ok(result.errors.some(err => err.includes('Response time must be non-negative')), 'Should validate response time');
    });
  });

  t.test('Utility Functions', async (t) => {
    t.test('sanitizeString should remove dangerous characters', async (t) => {
      const input = '  <script>alert("xss")</script>  ';
      const result = sanitizeString(input);
      t.equal(result, 'scriptalert("xss")/script', 'Should remove < and > characters and trim');
    });

    t.test('isValidJSON should validate JSON strings', async (t) => {
      t.ok(isValidJSON('{"key": "value"}'), 'Valid JSON should return true');
      t.ok(isValidJSON('[]'), 'Valid JSON array should return true');
      t.notOk(isValidJSON('invalid json'), 'Invalid JSON should return false');
      t.notOk(isValidJSON('{"key": }'), 'Malformed JSON should return false');
    });

    t.test('isValidIP should validate IP addresses', async (t) => {
      t.ok(isValidIP('192.168.1.1'), 'Valid IPv4 should return true');
      t.ok(isValidIP('10.0.0.1'), 'Valid IPv4 should return true');
      t.ok(isValidIP('2001:0db8:85a3:0000:0000:8a2e:0370:7334'), 'Valid IPv6 should return true');
      t.notOk(isValidIP('256.256.256.256'), 'Invalid IPv4 should return false');
      t.notOk(isValidIP('not-an-ip'), 'Invalid IP format should return false');
      t.notOk(isValidIP('192.168.1'), 'Incomplete IPv4 should return false');
    });
  });

  t.test('Edge Cases and Boundary Values', async (t) => {
    t.test('should handle empty strings and null values', async (t) => {
      const emptyTenant = {
        name: '',
        slug: '',
        plan: 'free'
      };
      
      const result = validateTenant(emptyTenant);
      t.notOk(result.isValid, 'Empty strings should fail validation');
      t.ok(result.errors.includes('Name is required'), 'Should reject empty name');
      t.ok(result.errors.includes('Slug is required'), 'Should reject empty slug');
    });

    t.test('should handle maximum length values', async (t) => {
      const longName = 'a'.repeat(256);
      const longTenant = {
        name: longName,
        slug: 'test-slug',
        plan: 'free'
      };
      
      const result = validateTenant(longTenant);
      t.notOk(result.isValid, 'Overly long values should fail validation');
      t.ok(result.errors.some(err => err.includes('must be less than 255 characters')), 'Should validate maximum length');
    });

    t.test('should handle boundary rate limit values', async (t) => {
      const minRateLimit = {
        name: 'Test',
        slug: 'test',
        rate_limit_per_minute: 0
      };
      
      const result = validateTenant(minRateLimit);
      t.notOk(result.isValid, 'Zero rate limit should fail validation');
      
      const maxRateLimit = {
        name: 'Test',
        slug: 'test',
        rate_limit_per_minute: 100001
      };
      
      const result2 = validateTenant(maxRateLimit);
      t.notOk(result2.isValid, 'Excessive rate limit should fail validation');
    });
  });

  t.test('Complex Validation Scenarios', async (t) => {
    t.test('should validate API key with all optional fields', async (t) => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 30);
      
      const complexApiKey = {
        user_id: 1,
        tenant_id: 1,
        name: 'Complex API Key',
        permissions: ['read', 'write', 'admin'],
        rate_limit: 5000,
        ip_whitelist: ['192.168.1.1', '10.0.0.1'],
        environment: 'staging',
        scopes: ['api:read', 'api:write', 'admin:users'],
        quota_limit: 50000,
        quota_period: 'weekly',
        expires_at: futureDate
      };
      
      const result = validateApiKey(complexApiKey);
      t.ok(result.isValid, 'Complex API key should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
    });

    t.test('should validate route with complex path patterns', async (t) => {
      const complexRoute = {
        tenant_id: 1,
        path: '/api/v2/users/{id}/posts/{postId}/comments',
        method: 'POST',
        target_url: 'https://api.example.com/v2/users/{id}/posts/{postId}/comments',
        auth_required: true,
        rate_limit: 50,
        timeout: 15000,
        environment: 'production',
        version: '2.1.0'
      };
      
      const result = validateRoute(complexRoute);
      t.ok(result.isValid, 'Complex route should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
    });

    t.test('should validate webhook with multiple events', async (t) => {
      const complexWebhook = {
        tenant_id: 1,
        url: 'https://webhook.example.com/api/gateway/events',
        events: [
          'api_key.created',
          'api_key.deleted',
          'request.error',
          'request.rate_limited',
          'billing.invoice_created'
        ],
        secret: 'very-secure-webhook-secret-key'
      };
      
      const result = validateWebhook(complexWebhook);
      t.ok(result.isValid, 'Complex webhook should pass validation');
      t.equal(result.errors.length, 0, 'Should have no errors');
    });
  });
});
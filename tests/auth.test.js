const { test } = require('tap');
const { build } = require('./helper');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

test('Authentication Plugin Tests', async (t) => {
  const app = await build(t);

  t.test('API Key Authentication', async (t) => {
    t.test('should authenticate with valid API key', async (t) => {
      // Mock database response
      app.db.getApiKeyByHash = async (hash) => ({
        id: 1,
        user_id: 1,
        is_active: true,
        expires_at: null,
        ip_whitelist: null,
        permissions: ['read', 'write'],
        roles: ['user'],
        email: 'test@example.com',
        user_name: 'Test User',
        tenant_id: 1
      });

      app.rateLimit.getCachedApiKey = async () => null;
      app.rateLimit.cacheApiKey = async () => {};

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': 'test-api-key'
        }
      });

      t.equal(response.statusCode, 200);
      const payload = JSON.parse(response.payload);
      t.equal(payload.authenticated, true);
      t.equal(payload.authMethod, 'api_key');
    });

    t.test('should reject invalid API key', async (t) => {
      app.db.getApiKeyByHash = async () => null;
      app.rateLimit.getCachedApiKey = async () => null;

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': 'invalid-key'
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Unauthorized');
    });

    t.test('should reject inactive API key', async (t) => {
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        is_active: false,
        expires_at: null,
        ip_whitelist: null,
        permissions: ['read'],
        roles: ['user']
      });

      app.rateLimit.getCachedApiKey = async () => null;

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': 'inactive-key'
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.match(payload.message, /inactive/);
    });

    t.test('should reject expired API key', async (t) => {
      app.db.getApiKeyByHash = async () => ({
        id: 1,
        user_id: 1,
        is_active: true,
        expires_at: new Date(Date.now() - 86400000), // Yesterday
        ip_whitelist: null,
        permissions: ['read'],
        roles: ['user']
      });

      app.rateLimit.getCachedApiKey = async () => null;

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'x-api-key': 'expired-key'
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.match(payload.message, /expired/);
    });
  });

  t.test('JWT Authentication', async (t) => {
    const jwtSecret = 'test-secret';
    process.env.JWT_SECRET = jwtSecret;

    t.test('should authenticate with valid JWT token', async (t) => {
      const payload = {
        id: 1,
        email: 'test@example.com',
        tenant_id: 1,
        permissions: ['read', 'write'],
        roles: ['user']
      };
      const token = jwt.sign(payload, jwtSecret, { expiresIn: '1h' });

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Bearer ${token}`
        }
      });

      t.equal(response.statusCode, 200);
      const responsePayload = JSON.parse(response.payload);
      t.equal(responsePayload.authenticated, true);
      t.equal(responsePayload.authMethod, 'jwt');
    });

    t.test('should reject invalid JWT token', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': 'Bearer invalid-token'
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Unauthorized');
    });

    t.test('should reject expired JWT token', async (t) => {
      const payload = { id: 1, email: 'test@example.com' };
      const token = jwt.sign(payload, jwtSecret, { expiresIn: '-1h' });

      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Bearer ${token}`
        }
      });

      t.equal(response.statusCode, 401);
      const responsePayload = JSON.parse(response.payload);
      t.equal(responsePayload.error, 'Unauthorized');
    });
  });

  t.test('Basic Authentication', async (t) => {
    t.test('should authenticate with valid credentials', async (t) => {
      app.db.getDeveloperByEmail = async (email) => ({
        id: 1,
        email: 'test@example.com',
        name: 'Test User',
        is_active: true,
        password_hash: '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj/RjkrHvxIm', // 'password'
        tenant_id: 1,
        permissions: ['read'],
        roles: ['developer']
      });

      const credentials = Buffer.from('test@example.com:password').toString('base64');
      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Basic ${credentials}`
        }
      });

      t.equal(response.statusCode, 200);
      const payload = JSON.parse(response.payload);
      t.equal(payload.authenticated, true);
      t.equal(payload.authMethod, 'basic');
    });

    t.test('should reject invalid credentials', async (t) => {
      app.db.getDeveloperByEmail = async () => null;

      const credentials = Buffer.from('invalid@example.com:wrongpassword').toString('base64');
      const response = await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: {
          'authorization': `Basic ${credentials}`
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Unauthorized');
    });
  });

  t.test('Role-based Authorization', async (t) => {
    t.test('should allow access with required role', async (t) => {
      // Mock authenticated user with admin role
      app.addHook('preHandler', async (request, reply) => {
        request.user = {
          id: 1,
          email: 'admin@example.com',
          roles: ['admin'],
          permissions: ['read', 'write', 'admin']
        };
      });

      const response = await app.inject({
        method: 'GET',
        url: '/admin-only'
      });

      t.equal(response.statusCode, 200);
    });

    t.test('should deny access without required role', async (t) => {
      // Reset hooks
      app.removeAllHooks('preHandler');
      
      app.addHook('preHandler', async (request, reply) => {
        request.user = {
          id: 1,
          email: 'user@example.com',
          roles: ['user'],
          permissions: ['read']
        };
      });

      const response = await app.inject({
        method: 'GET',
        url: '/admin-only'
      });

      t.equal(response.statusCode, 403);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Forbidden');
    });
  });

  t.test('Permission-based Authorization', async (t) => {
    t.test('should allow access with required permission', async (t) => {
      app.removeAllHooks('preHandler');
      
      app.addHook('preHandler', async (request, reply) => {
        request.user = {
          id: 1,
          email: 'user@example.com',
          roles: ['user'],
          permissions: ['read', 'write']
        };
      });

      const response = await app.inject({
        method: 'GET',
        url: '/write-access'
      });

      t.equal(response.statusCode, 200);
    });

    t.test('should deny access without required permission', async (t) => {
      app.removeAllHooks('preHandler');
      
      app.addHook('preHandler', async (request, reply) => {
        request.user = {
          id: 1,
          email: 'user@example.com',
          roles: ['user'],
          permissions: ['read']
        };
      });

      const response = await app.inject({
        method: 'GET',
        url: '/write-access'
      });

      t.equal(response.statusCode, 403);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Forbidden');
    });
  });

  t.test('Token Refresh', async (t) => {
    const jwtSecret = 'test-secret';
    const refreshSecret = 'test-refresh-secret';
    process.env.JWT_SECRET = jwtSecret;
    process.env.JWT_REFRESH_SECRET = refreshSecret;

    t.test('should refresh token with valid refresh token', async (t) => {
      const payload = {
        id: 1,
        email: 'test@example.com',
        tenant_id: 1,
        permissions: ['read'],
        roles: ['user']
      };
      const refreshToken = jwt.sign(payload, refreshSecret, { expiresIn: '7d' });

      const response = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: {
          refreshToken: refreshToken
        }
      });

      t.equal(response.statusCode, 200);
      const responsePayload = JSON.parse(response.payload);
      t.ok(responsePayload.accessToken);
      t.ok(responsePayload.refreshToken);
      t.equal(responsePayload.expiresIn, 15 * 60);
    });

    t.test('should reject invalid refresh token', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: {
          refreshToken: 'invalid-refresh-token'
        }
      });

      t.equal(response.statusCode, 401);
      const payload = JSON.parse(response.payload);
      t.equal(payload.error, 'Unauthorized');
    });
  });

  t.test('Utility Functions', async (t) => {
    t.test('should hash API key correctly', (t) => {
      const apiKey = 'test-api-key';
      const hash1 = app.auth.hashApiKey(apiKey);
      const hash2 = app.auth.hashApiKey(apiKey);
      
      t.equal(hash1, hash2);
      t.equal(hash1.length, 64); // SHA-256 hex string length
      t.end();
    });

    t.test('should generate unique API keys', (t) => {
      const key1 = app.auth.generateApiKey();
      const key2 = app.auth.generateApiKey();
      
      t.not(key1, key2);
      t.ok(key1.startsWith('gw_'));
      t.ok(key2.startsWith('gw_'));
      t.end();
    });

    t.test('should parse Basic Auth header correctly', (t) => {
      const credentials = Buffer.from('username:password').toString('base64');
      const authHeader = `Basic ${credentials}`;
      
      const parsed = app.auth.parseBasicAuth(authHeader);
      t.equal(parsed.username, 'username');
      t.equal(parsed.password, 'password');
      t.end();
    });

    t.test('should check permissions correctly', (t) => {
      t.ok(app.auth.hasPermission(['read', 'write'], 'read'));
      t.ok(app.auth.hasPermission(['admin'], 'anything'));
      t.ok(app.auth.hasPermission(['*'], 'anything'));
      t.notOk(app.auth.hasPermission(['read'], 'write'));
      t.notOk(app.auth.hasPermission(null, 'read'));
      t.end();
    });

    t.test('should check roles correctly', (t) => {
      t.ok(app.auth.hasRole(['user', 'admin'], 'user'));
      t.ok(app.auth.hasRole(['admin'], 'anything'));
      t.ok(app.auth.hasRole(['super_admin'], 'anything'));
      t.notOk(app.auth.hasRole(['user'], 'admin'));
      t.notOk(app.auth.hasRole(null, 'user'));
      t.end();
    });
  });
});
const { test } = require('tap');
const { build } = require('./helper');

test('health check endpoint', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/health'
  });

  t.equal(res.statusCode, 200);
  const payload = JSON.parse(res.payload);
  t.equal(payload.status, 'healthy');
  t.ok(payload.timestamp);
  t.type(payload.uptime, 'number');
});

test('public hello endpoint', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/hello'
  });

  t.equal(res.statusCode, 200);
  const payload = JSON.parse(res.payload);
  t.equal(payload.message, 'Hello from Enterprise API Gateway!');
  t.ok(payload.timestamp);
});

test('protected endpoint without API key', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/secure-data'
  });

  t.equal(res.statusCode, 401);
  const payload = JSON.parse(res.payload);
  t.equal(payload.error, 'Unauthorized');
});

test('protected endpoint with valid API key', async (t) => {
  const app = await build(t);

  // Mock API key validation
  app.decorate('authenticate', async function(request, reply) {
    request.apiKey = {
      id: 1,
      name: 'Test Key',
      permissions: '["read", "write"]',
      rate_limit: 1000
    };
    request.user = {
      id: 1,
      email: 'test@example.com',
      name: 'Test User',
      tenant_id: 1
    };
  });

  const res = await app.inject({
    method: 'GET',
    url: '/secure-data',
    headers: {
      'X-API-Key': 'test-key'
    }
  });

  t.equal(res.statusCode, 200);
  const payload = JSON.parse(res.payload);
  t.equal(payload.message, 'Access granted to secure data');
  t.ok(payload.user);
  t.ok(payload.data);
});

test('admin endpoint without admin key', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/admin/stats'
  });

  t.equal(res.statusCode, 401);
});

test('admin endpoint with valid admin key', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/admin/stats',
    headers: {
      'X-Admin-Key': process.env.ADMIN_API_KEY || 'test-admin-key'
    }
  });

  t.equal(res.statusCode, 200);
  const payload = JSON.parse(res.payload);
  t.ok(payload.overview);
  t.ok(payload.top_tenants);
});

test('rate limiting', async (t) => {
  const app = await build(t);

  // Mock rate limit check to always fail
  app.decorate('rateLimitCheck', async function(request, reply) {
    reply.code(429).send({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded'
    });
  });

  app.decorate('authenticate', async function(request, reply) {
    request.apiKey = { id: 1, rate_limit: 1 };
    request.user = { tenant_id: 1 };
  });

  const res = await app.inject({
    method: 'GET',
    url: '/secure-data',
    headers: {
      'X-API-Key': 'test-key'
    }
  });

  t.equal(res.statusCode, 429);
  const payload = JSON.parse(res.payload);
  t.equal(payload.error, 'Too Many Requests');
});

test('metrics endpoint', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/metrics'
  });

  t.equal(res.statusCode, 200);
  t.ok(res.payload.includes('# HELP'));
  t.ok(res.payload.includes('# TYPE'));
});

test('OpenAPI documentation', async (t) => {
  const app = await build(t);

  const res = await app.inject({
    method: 'GET',
    url: '/openapi.json'
  });

  t.equal(res.statusCode, 200);
  const payload = JSON.parse(res.payload);
  t.ok(payload.info);
  t.ok(payload.paths);
});

test('webhook creation', async (t) => {
  const app = await build(t);

  app.decorate('authenticate', async function(request, reply) {
    request.user = { tenant_id: 1 };
  });

  const res = await app.inject({
    method: 'POST',
    url: '/webhooks',
    headers: {
      'X-API-Key': 'test-key',
      'Content-Type': 'application/json'
    },
    payload: {
      url: 'https://example.com/webhook',
      events: ['rate_limit_exceeded', 'auth_failure']
    }
  });

  t.equal(res.statusCode, 201);
  const payload = JSON.parse(res.payload);
  t.ok(payload.id);
  t.equal(payload.url, 'https://example.com/webhook');
  t.ok(payload.secret);
});
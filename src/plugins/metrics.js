const fp = require('fastify-plugin');
const client = require('prom-client');

async function metricsPlugin(fastify, options) {
  // Create a Registry
  const register = new client.Registry();
  
  // Add default metrics
  client.collectDefaultMetrics({ register });

  // Custom metrics
  const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code', 'tenant_id'],
    registers: [register]
  });

  const httpRequestDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code', 'tenant_id'],
    buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10],
    registers: [register]
  });

  const rateLimitHits = new client.Counter({
    name: 'rate_limit_hits_total',
    help: 'Total number of rate limit hits',
    labelNames: ['tenant_id', 'api_key_id'],
    registers: [register]
  });

  const activeApiKeys = new client.Gauge({
    name: 'active_api_keys_total',
    help: 'Total number of active API keys',
    labelNames: ['tenant_id'],
    registers: [register]
  });

  const authFailures = new client.Counter({
    name: 'auth_failures_total',
    help: 'Total number of authentication failures',
    labelNames: ['type', 'reason'],
    registers: [register]
  });

  // Decorate fastify with metrics
  fastify.decorate('metrics', {
    register,
    httpRequestsTotal,
    httpRequestDuration,
    rateLimitHits,
    activeApiKeys,
    authFailures,

    // Helper methods
    recordRequest(method, route, statusCode, duration, tenantId = 'unknown') {
      const labels = { method, route, status_code: statusCode, tenant_id: tenantId };
      httpRequestsTotal.inc(labels);
      httpRequestDuration.observe(labels, duration / 1000); // Convert to seconds
    },

    recordRateLimitHit(tenantId, apiKeyId) {
      rateLimitHits.inc({ tenant_id: tenantId, api_key_id: apiKeyId });
    },

    recordAuthFailure(type, reason) {
      authFailures.inc({ type, reason });
    },

    async updateActiveApiKeys() {
      try {
        // This would typically query the database for active keys per tenant
        // For now, we'll use a placeholder
        activeApiKeys.set({ tenant_id: 'demo-company' }, 5);
        activeApiKeys.set({ tenant_id: 'startup-inc' }, 2);
      } catch (error) {
        fastify.log.error('Failed to update active API keys metric:', error);
      }
    }
  });

  // Metrics endpoint
  fastify.get('/metrics', async (request, reply) => {
    reply.type('text/plain');
    return register.metrics();
  });

  // Request tracking hook
  fastify.addHook('onRequest', async (request, reply) => {
    request.startTime = Date.now();
  });

  fastify.addHook('onResponse', async (request, reply) => {
    const duration = Date.now() - request.startTime;
    const tenantId = request.user?.tenant_id || request.apiKey?.tenant_id || 'unknown';
    
    fastify.metrics.recordRequest(
      request.method,
      request.routerPath || request.url,
      reply.statusCode,
      duration,
      tenantId
    );

    // Record analytics data if analytics plugin is available
    if (fastify.analytics && request.apiKey) {
      const analyticsData = {
        status_code: reply.statusCode,
        response_time: duration,
        request_size: parseInt(request.headers['content-length']) || 0,
        response_size: reply.getHeader('content-length') || 0,
        ip_address: request.ip,
        user_agent: request.headers['user-agent']
      };

      fastify.analytics.recordMetric(
        tenantId,
        request.apiKey.id,
        request.url,
        request.method,
        analyticsData
      );
    }

    // Log request to database
    if (request.apiKey) {
      try {
        await fastify.db.logRequest({
          api_key_id: request.apiKey.id,
          endpoint: request.url,
          method: request.method,
          status_code: reply.statusCode,
          response_time: duration,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
          tenant_id: tenantId
        });
      } catch (error) {
        fastify.log.error('Failed to log request:', error);
      }
    }
  });

  // Update metrics periodically
  setInterval(() => {
    fastify.metrics.updateActiveApiKeys();
  }, 30000); // Every 30 seconds

  fastify.log.info('Metrics plugin registered successfully');
}

module.exports = fp(metricsPlugin);
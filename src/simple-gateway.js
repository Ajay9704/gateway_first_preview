const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Simple mock data
const mockApiKeys = {
  'demo-key-123-hash': {
    id: 1,
    user_id: 1,
    name: 'Demo API Key',
    permissions: ['read', 'write'],
    rate_limit: 1000,
    is_active: true,
    tenant_id: 1,
    email: 'admin@demo-company.com',
    user_name: 'Admin User'
  }
};

const requestCounts = new Map();

async function start() {
  try {
    // CORS
    await fastify.register(require('@fastify/cors'), {
      origin: true
    });

    // Simple auth middleware
    fastify.decorate('authenticate', async function(request, reply) {
      const apiKey = request.headers['x-api-key'];
      
      if (!apiKey) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'API key required'
        });
        return;
      }

      const keyData = mockApiKeys[apiKey];
      if (!keyData) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Invalid API key'
        });
        return;
      }

      request.apiKey = keyData;
      request.user = {
        id: keyData.user_id,
        email: keyData.email,
        name: keyData.user_name,
        tenant_id: keyData.tenant_id
      };
    });

    // Simple rate limiting
    fastify.decorate('rateLimitCheck', async function(request, reply) {
      if (!request.apiKey) return;
      
      const keyId = request.apiKey.id;
      const now = Math.floor(Date.now() / 60000); // 1-minute windows
      const key = `${keyId}:${now}`;
      
      const current = requestCounts.get(key) || 0;
      if (current >= request.apiKey.rate_limit) {
        reply.code(429).send({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded'
        });
        return;
      }
      
      requestCounts.set(key, current + 1);
    });

    // Admin auth
    fastify.decorate('authenticateAdmin', async function(request, reply) {
      const adminKey = request.headers['x-admin-key'];
      
      if (!adminKey || adminKey !== process.env.ADMIN_API_KEY) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Admin access required'
        });
        return;
      }
    });

    // Routes
    // Health check
    fastify.get('/health', async (request, reply) => {
      return {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: '1.0.0'
      };
    });

    // Public hello
    fastify.get('/hello', async (request, reply) => {
      return {
        message: 'Hello from Enterprise API Gateway!',
        timestamp: new Date().toISOString(),
        ip: request.ip
      };
    });

    // Protected endpoint
    fastify.get('/secure-data', {
      preHandler: [fastify.authenticate, fastify.rateLimitCheck]
    }, async (request, reply) => {
      return {
        message: 'Access granted to secure data',
        user: request.user,
        data: {
          secret: 'This is confidential information',
          timestamp: new Date().toISOString(),
          permissions: request.apiKey.permissions
        }
      };
    });

    // Admin stats
    fastify.get('/admin/stats', {
      preHandler: [fastify.authenticateAdmin]
    }, async (request, reply) => {
      return {
        overview: {
          total_users: 2,
          total_tenants: 2,
          active_api_keys: Object.keys(mockApiKeys).length,
          total_requests_today: Array.from(requestCounts.values()).reduce((a, b) => a + b, 0)
        },
        top_tenants: [
          { tenant_name: 'Demo Company', requests_today: 10, active_keys: 1 },
          { tenant_name: 'Startup Inc', requests_today: 5, active_keys: 1 }
        ]
      };
    });

    // Metrics endpoint
    fastify.get('/metrics', async (request, reply) => {
      reply.type('text/plain');
      return `# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",status="200"} ${Array.from(requestCounts.values()).reduce((a, b) => a + b, 0)}

# HELP gateway_uptime_seconds Gateway uptime in seconds
# TYPE gateway_uptime_seconds gauge
gateway_uptime_seconds ${process.uptime()}
`;
    });

    // Simple Swagger docs
    await fastify.register(require('@fastify/swagger'), {
      swagger: {
        info: {
          title: 'Enterprise API Gateway',
          description: 'Simple API Gateway for testing',
          version: '1.0.0'
        },
        schemes: ['http'],
        consumes: ['application/json'],
        produces: ['application/json']
      }
    });

    await fastify.register(require('@fastify/swagger-ui'), {
      routePrefix: '/docs'
    });

    // Start server
    const port = 3010;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🚀 Simple API Gateway running on port ${port}`);
    console.log(`📚 Documentation: http://localhost:${port}/docs`);
    console.log(`🔧 Test endpoints:`);
    console.log(`   GET http://localhost:${port}/hello`);
    console.log(`   GET http://localhost:${port}/secure-data (X-API-Key: demo-key-123-hash)`);
    console.log(`   GET http://localhost:${port}/admin/stats (X-Admin-Key: ${process.env.ADMIN_API_KEY})`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
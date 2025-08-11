const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Register plugins
async function start() {
  try {
    // CORS
    await fastify.register(require('@fastify/cors'), {
      origin: true
    });

    // Mock Database (for development without PostgreSQL)
    await fastify.register(require('./plugins/database-mock'));
    
    // Mock Redis (for development without Redis)
    await fastify.register(require('./plugins/redis-mock'));
    
    // Authentication
    await fastify.register(require('./plugins/auth'));
    
    // Rate Limiting
    await fastify.register(require('./plugins/rateLimit'));
    
    // Metrics
    await fastify.register(require('./plugins/metrics'));
    
    // Webhooks
    await fastify.register(require('./plugins/webhooks'));
    
    // Monetization
    await fastify.register(require('./plugins/monetization'));
    
    // Request/Response Validation
    await fastify.register(require('./plugins/validation'));
    
    // Swagger Documentation
    await fastify.register(require('@fastify/swagger'), {
      swagger: {
        info: {
          title: 'Enterprise API Gateway',
          description: 'Complete API Gateway with authentication, rate limiting, and observability',
          version: '1.0.0'
        },
        host: 'localhost:3005',
        schemes: ['http', 'https'],
        consumes: ['application/json'],
        produces: ['application/json'],
        securityDefinitions: {
          apiKey: {
            type: 'apiKey',
            name: 'X-API-Key',
            in: 'header'
          }
        }
      }
    });

    await fastify.register(require('@fastify/swagger-ui'), {
      routePrefix: '/docs',
      uiConfig: {
        docExpansion: 'full',
        deepLinking: false
      }
    });

    // Routes
    await fastify.register(require('./routes/public'));
    await fastify.register(require('./routes/protected'));
    await fastify.register(require('./routes/admin'));
    await fastify.register(require('./routes/proxy'));

    // Start server
    const port = process.env.PORT || 3005;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🚀 API Gateway running on port ${port} (Development Mode)`);
    console.log(`📚 Documentation available at http://localhost:${port}/docs`);
    console.log(`🔧 Using mock database and Redis for development`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
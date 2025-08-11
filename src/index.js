const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Register plugins
async function start() {
  try {
    // CORS
    await fastify.register(require('@fastify/cors'), {
      origin: true
    });

    // Database
    await fastify.register(require('./plugins/database'));
    
    // Redis
    await fastify.register(require('./plugins/redis'));
    
    // Authentication
    await fastify.register(require('./plugins/auth'));
    
    // Security Enhancements
    await fastify.register(require('./plugins/security'));
    await fastify.register(require('./plugins/auditLog'));
    await fastify.register(require('./plugins/gdpr'));
    
    // Rate Limiting
    await fastify.register(require('./plugins/rateLimit'));
    
    // Metrics and Analytics
    await fastify.register(require('./plugins/metrics'));
    await fastify.register(require('./plugins/analytics'));
    await fastify.register(require('./plugins/alerting'));
    
    // Webhooks
    await fastify.register(require('./plugins/webhooks'));
    
    // Monetization
    await fastify.register(require('./plugins/monetization'));
    
    // Request/Response Validation
    await fastify.register(require('./plugins/validation'));
    
    // OpenAPI Integration
    await fastify.register(require('./plugins/openapi'));
    
    // Swagger Documentation
    await fastify.register(require('@fastify/swagger'), {
      swagger: {
        info: {
          title: 'Enterprise API Gateway',
          description: 'Complete API Gateway with authentication, rate limiting, and observability',
          version: '1.0.0'
        },
        host: 'localhost:3000',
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

    // Serve admin dashboard static files
    await fastify.register(require('@fastify/static'), {
      root: require('path').join(__dirname, '../admin-dashboard/dist'),
      prefix: '/admin/',
      decorateReply: false
    });

    // Routes
    await fastify.register(require('./routes/public'));
    await fastify.register(require('./routes/protected'));
    await fastify.register(require('./routes/admin'));
    await fastify.register(require('./routes/admin-api'));
    await fastify.register(require('./routes/developer-api'));
    await fastify.register(require('./routes/openapi'));
    await fastify.register(require('./routes/analytics'));
    await fastify.register(require('./routes/environment'));
    await fastify.register(require('./routes/security'), { prefix: '/admin/security' });
    await fastify.register(require('./routes/proxy'));

    // Start server
    const port = process.env.PORT || 3000;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🚀 API Gateway running on port ${port}`);
    console.log(`📚 Documentation available at http://localhost:${port}/docs`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
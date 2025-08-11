async function publicRoutes(fastify, options) {
  
  // Health check endpoint
  fastify.get('/health', {
    schema: {
      description: 'Health check endpoint',
      tags: ['Health'],
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            timestamp: { type: 'string' },
            uptime: { type: 'number' },
            version: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0'
    };
  });

  // Public hello endpoint with IP rate limiting
  fastify.get('/hello', {
    preHandler: [fastify.ipRateLimit],
    schema: {
      description: 'Public hello endpoint',
      tags: ['Public'],
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            timestamp: { type: 'string' },
            ip: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    return {
      message: 'Hello from Enterprise API Gateway!',
      timestamp: new Date().toISOString(),
      ip: request.ip
    };
  });

  // API status endpoint
  fastify.get('/status', {
    preHandler: [fastify.ipRateLimit],
    schema: {
      description: 'API Gateway status',
      tags: ['Status'],
      response: {
        200: {
          type: 'object',
          properties: {
            gateway: { type: 'string' },
            database: { type: 'string' },
            redis: { type: 'string' },
            timestamp: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    let dbStatus = 'connected';
    let redisStatus = 'connected';

    // Check database connection
    try {
      await fastify.db.pool.query('SELECT 1');
    } catch (error) {
      dbStatus = 'disconnected';
    }

    // Check Redis connection
    try {
      await fastify.redis.ping();
    } catch (error) {
      redisStatus = 'disconnected';
    }

    return {
      gateway: 'running',
      database: dbStatus,
      redis: redisStatus,
      timestamp: new Date().toISOString()
    };
  });

  // OpenAPI spec endpoint
  fastify.get('/openapi.json', {
    schema: {
      description: 'OpenAPI specification',
      tags: ['Documentation'],
      response: {
        200: {
          type: 'object'
        }
      }
    }
  }, async (request, reply) => {
    return fastify.swagger();
  });

}

module.exports = publicRoutes;
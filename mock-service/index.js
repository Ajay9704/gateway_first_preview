const fastify = require('fastify')({ logger: true });

async function start() {
  try {
    // Health check endpoint
    fastify.get('/health', async (request, reply) => {
      return {
        status: 'healthy',
        service: 'mock-microservice',
        timestamp: new Date().toISOString()
      };
    });

    // Mock user service endpoints
    fastify.get('/users', async (request, reply) => {
      const userId = request.headers['x-user-id'];
      const tenantId = request.headers['x-tenant-id'];
      
      return {
        users: [
          { id: 1, name: 'John Doe', email: 'john@example.com', tenant_id: tenantId },
          { id: 2, name: 'Jane Smith', email: 'jane@example.com', tenant_id: tenantId }
        ],
        requesting_user: userId,
        tenant: tenantId
      };
    });

    fastify.get('/users/:id', async (request, reply) => {
      const { id } = request.params;
      const userId = request.headers['x-user-id'];
      
      if (id === '999') {
        reply.code(404).send({ error: 'User not found' });
        return;
      }
      
      return {
        id: parseInt(id),
        name: `User ${id}`,
        email: `user${id}@example.com`,
        created_at: new Date().toISOString(),
        requesting_user: userId
      };
    });

    fastify.post('/users', async (request, reply) => {
      const { name, email } = request.body || {};
      const userId = request.headers['x-user-id'];
      
      if (!name || !email) {
        reply.code(400).send({ error: 'Name and email are required' });
        return;
      }
      
      reply.code(201).send({
        id: Math.floor(Math.random() * 1000),
        name,
        email,
        created_at: new Date().toISOString(),
        created_by: userId
      });
    });

    // Mock order service endpoints
    fastify.get('/orders', async (request, reply) => {
      const userId = request.headers['x-user-id'];
      const tenantId = request.headers['x-tenant-id'];
      
      return {
        orders: [
          { 
            id: 1, 
            user_id: userId, 
            amount: 99.99, 
            status: 'completed',
            tenant_id: tenantId,
            created_at: new Date().toISOString()
          },
          { 
            id: 2, 
            user_id: userId, 
            amount: 149.99, 
            status: 'pending',
            tenant_id: tenantId,
            created_at: new Date().toISOString()
          }
        ],
        total: 2
      };
    });

    fastify.post('/orders', async (request, reply) => {
      const { amount, items } = request.body || {};
      const userId = request.headers['x-user-id'];
      const tenantId = request.headers['x-tenant-id'];
      
      if (!amount || !items) {
        reply.code(400).send({ error: 'Amount and items are required' });
        return;
      }
      
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 100));
      
      reply.code(201).send({
        id: Math.floor(Math.random() * 10000),
        user_id: userId,
        tenant_id: tenantId,
        amount,
        items,
        status: 'pending',
        created_at: new Date().toISOString()
      });
    });

    // Mock public service endpoints
    fastify.get('/public/info', async (request, reply) => {
      return {
        message: 'This is public information',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        features: ['feature1', 'feature2', 'feature3']
      };
    });

    fastify.get('/public/status', async (request, reply) => {
      return {
        service: 'public-api',
        status: 'operational',
        uptime: process.uptime(),
        memory_usage: process.memoryUsage(),
        timestamp: new Date().toISOString()
      };
    });

    // Simulate slow endpoint
    fastify.get('/slow', async (request, reply) => {
      const delay = parseInt(request.query.delay) || 2000;
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return {
        message: `Response after ${delay}ms delay`,
        timestamp: new Date().toISOString()
      };
    });

    // Simulate error endpoint
    fastify.get('/error', async (request, reply) => {
      const errorCode = parseInt(request.query.code) || 500;
      reply.code(errorCode).send({
        error: 'Simulated error',
        code: errorCode,
        timestamp: new Date().toISOString()
      });
    });

    const port = process.env.MOCK_PORT || 4000;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🎭 Mock Microservice running on port ${port}`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
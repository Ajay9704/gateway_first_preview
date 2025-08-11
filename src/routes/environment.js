const environmentService = require('../services/environmentService');

async function environmentRoutes(fastify, options) {
  // Get all environments
  fastify.get('/environments', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const environments = await environmentService.getAllEnvironments();
      return { environments };
    } catch (error) {
      fastify.log.error('Error fetching environments:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch environments'
      });
    }
  });

  // Get environment by slug
  fastify.get('/environments/:slug', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const { slug } = request.params;
      const environment = await environmentService.getEnvironmentBySlug(slug);
      
      if (!environment) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'Environment not found'
        });
      }
      
      return { environment };
    } catch (error) {
      fastify.log.error('Error fetching environment:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch environment'
      });
    }
  });

  // Create new environment
  fastify.post('/environments', {
    preHandler: [fastify.authenticate, fastify.requireAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['name', 'slug'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          slug: { type: 'string', pattern: '^[a-z0-9-]+$', minLength: 1, maxLength: 50 },
          description: { type: 'string', maxLength: 500 },
          config: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const environment = await environmentService.createEnvironment(request.body);
      return reply.code(201).send({ environment });
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        return reply.code(409).send({
          error: 'Conflict',
          message: 'Environment with this slug already exists'
        });
      }
      
      fastify.log.error('Error creating environment:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create environment'
      });
    }
  });

  // Update environment
  fastify.put('/environments/:id', {
    preHandler: [fastify.authenticate, fastify.requireAdmin],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 100 },
          description: { type: 'string', maxLength: 500 },
          is_active: { type: 'boolean' },
          config: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const environment = await environmentService.updateEnvironment(id, request.body);
      
      if (!environment) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'Environment not found'
        });
      }
      
      return { environment };
    } catch (error) {
      fastify.log.error('Error updating environment:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update environment'
      });
    }
  });

  // Get environment routes
  fastify.get('/environments/:id/routes', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { tenant_id } = request.query;
      
      const routes = await environmentService.getEnvironmentRoutes(id, tenant_id);
      return { routes };
    } catch (error) {
      fastify.log.error('Error fetching environment routes:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch environment routes'
      });
    }
  });

  // Create or update route
  fastify.post('/environments/:id/routes', {
    preHandler: [fastify.authenticate, fastify.requireAdmin],
    schema: {
      params: {
        type: 'object',
        properties: {
          id: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        required: ['path', 'method', 'target_url'],
        properties: {
          tenant_id: { type: 'integer' },
          path: { type: 'string', minLength: 1 },
          method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'] },
          target_url: { type: 'string', format: 'uri' },
          auth_required: { type: 'boolean' },
          rate_limit: { type: 'integer', minimum: 1 },
          timeout: { type: 'integer', minimum: 1000, maximum: 300000 },
          policies: { type: 'array', items: { type: 'object' } }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const routeData = { ...request.body, environment_id: id };
      
      const route = await environmentService.upsertRoute(routeData);
      return reply.code(201).send({ route });
    } catch (error) {
      fastify.log.error('Error creating/updating route:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create/update route'
      });
    }
  });

  // Promote environment
  fastify.post('/environments/:sourceId/promote/:targetId', {
    preHandler: [fastify.authenticate, fastify.requireAdmin],
    schema: {
      params: {
        type: 'object',
        properties: {
          sourceId: { type: 'integer' },
          targetId: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        properties: {
          includeRoutes: { type: 'boolean', default: true },
          replaceRoutes: { type: 'boolean', default: false }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { sourceId, targetId } = request.params;
      const userId = request.user.id;
      const options = request.body;
      
      const result = await environmentService.promoteEnvironment(sourceId, targetId, userId, options);
      return { deployment: result };
    } catch (error) {
      fastify.log.error('Error promoting environment:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to promote environment'
      });
    }
  });

  // Get environment analytics
  fastify.get('/environments/:id/analytics', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { start_date, end_date, tenant_id } = request.query;
      
      const options = {};
      if (start_date) options.startDate = new Date(start_date);
      if (end_date) options.endDate = new Date(end_date);
      if (tenant_id) options.tenantId = tenant_id;
      
      const analytics = await environmentService.getEnvironmentAnalytics(id, options);
      return { analytics };
    } catch (error) {
      fastify.log.error('Error fetching environment analytics:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch environment analytics'
      });
    }
  });

  // Get deployment history
  fastify.get('/environments/:id/deployments', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { limit = 50 } = request.query;
      
      const deployments = await environmentService.getDeploymentHistory(id, limit);
      return { deployments };
    } catch (error) {
      fastify.log.error('Error fetching deployment history:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch deployment history'
      });
    }
  });

  // Get environment API keys
  fastify.get('/environments/:id/api-keys', {
    preHandler: [fastify.authenticate, fastify.requireAdmin]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      const { tenant_id } = request.query;
      
      const apiKeys = await environmentService.getEnvironmentAPIKeys(id, tenant_id);
      return { apiKeys };
    } catch (error) {
      fastify.log.error('Error fetching environment API keys:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to fetch environment API keys'
      });
    }
  });

  // Switch API key environment
  fastify.post('/api-keys/:keyId/switch-environment', {
    preHandler: [fastify.authenticate, fastify.requireAdmin],
    schema: {
      params: {
        type: 'object',
        properties: {
          keyId: { type: 'integer' }
        }
      },
      body: {
        type: 'object',
        required: ['environment_id'],
        properties: {
          environment_id: { type: 'integer' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { keyId } = request.params;
      const { environment_id } = request.body;
      
      const apiKey = await environmentService.switchAPIKeyEnvironment(keyId, environment_id);
      
      if (!apiKey) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'API key not found'
        });
      }
      
      return { apiKey };
    } catch (error) {
      fastify.log.error('Error switching API key environment:', error);
      return reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to switch API key environment'
      });
    }
  });
}

module.exports = environmentRoutes;
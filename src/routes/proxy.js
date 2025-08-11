const axios = require('axios');

async function proxyRoutes(fastify, options) {
  
  // Load gateway configuration
  const gatewayConfig = {
    routes: [
      {
        path: '/api/users/*',
        target: process.env.USERS_SERVICE_URL || 'http://localhost:4001',
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        auth_required: true,
        rate_limit: 100
      },
      {
        path: '/api/orders/*',
        target: process.env.ORDERS_SERVICE_URL || 'http://localhost:4002',
        methods: ['GET', 'POST'],
        auth_required: true,
        rate_limit: 50
      },
      {
        path: '/api/public/*',
        target: process.env.PUBLIC_SERVICE_URL || 'http://localhost:4003',
        methods: ['GET'],
        auth_required: false,
        rate_limit: 200
      }
    ]
  };

  // Register proxy routes dynamically
  for (const route of gatewayConfig.routes) {
    const routePath = route.path.replace('*', '*');
    
    fastify.route({
      method: route.methods,
      url: routePath,
      preHandler: route.auth_required ? 
        [fastify.authenticate, fastify.rateLimitCheck] : 
        [fastify.ipRateLimit],
      schema: {
        description: `Proxy to ${route.target}`,
        tags: ['Proxy'],
        ...(route.auth_required && {
          security: [{ apiKey: [] }],
          headers: {
            type: 'object',
            properties: {
              'X-API-Key': { type: 'string' }
            },
            required: ['X-API-Key']
          }
        })
      },
      handler: async (request, reply) => {
        const startTime = Date.now();
        
        try {
          // Build target URL
          const targetPath = request.url.replace('/api', '');
          const targetUrl = `${route.target}${targetPath}`;
          
          // Prepare headers
          const headers = {
            'Content-Type': request.headers['content-type'] || 'application/json',
            'User-Agent': 'Enterprise-API-Gateway/1.0',
            'X-Forwarded-For': request.ip,
            'X-Forwarded-Proto': request.protocol,
            'X-Forwarded-Host': request.hostname
          };

          // Add user context if authenticated
          if (request.user) {
            headers['X-User-ID'] = request.user.id.toString();
            headers['X-User-Email'] = request.user.email;
            headers['X-Tenant-ID'] = request.user.tenant_id.toString();
          }

          // Forward original headers (except sensitive ones)
          const forwardHeaders = ['authorization', 'accept', 'accept-language', 'cache-control'];
          forwardHeaders.forEach(headerName => {
            if (request.headers[headerName]) {
              headers[headerName] = request.headers[headerName];
            }
          });

          // Make request to target service
          const response = await axios({
            method: request.method.toLowerCase(),
            url: targetUrl,
            headers,
            data: request.body,
            params: request.query,
            timeout: 30000, // 30 second timeout
            validateStatus: () => true // Don't throw on HTTP error status
          });

          // Forward response headers
          const responseHeaders = response.headers;
          Object.keys(responseHeaders).forEach(key => {
            if (!['content-encoding', 'content-length', 'transfer-encoding'].includes(key.toLowerCase())) {
              reply.header(key, responseHeaders[key]);
            }
          });

          // Add gateway headers
          reply.header('X-Gateway-Response-Time', `${Date.now() - startTime}ms`);
          reply.header('X-Gateway-Version', '1.0.0');

          // Return response
          reply.code(response.status).send(response.data);

        } catch (error) {
          const responseTime = Date.now() - startTime;
          
          fastify.log.error('Proxy request failed:', {
            error: error.message,
            target: route.target,
            path: request.url,
            method: request.method,
            responseTime
          });

          // Handle different error types
          if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
            reply.code(503).send({
              error: 'Service Unavailable',
              message: 'Target service is not available',
              target: route.target
            });
          } else if (error.code === 'ETIMEDOUT') {
            reply.code(504).send({
              error: 'Gateway Timeout',
              message: 'Target service did not respond in time',
              target: route.target
            });
          } else {
            reply.code(502).send({
              error: 'Bad Gateway',
              message: 'Error communicating with target service',
              target: route.target
            });
          }
        }
      }
    });
  }

  // Health check for all configured services
  fastify.get('/admin/services/health', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Check health of all configured services',
      tags: ['Admin'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            services: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  url: { type: 'string' },
                  status: { type: 'string' },
                  response_time: { type: 'number' },
                  error: { type: 'string' }
                }
              }
            },
            summary: {
              type: 'object',
              properties: {
                total: { type: 'number' },
                healthy: { type: 'number' },
                unhealthy: { type: 'number' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const services = [];
    
    // Check each configured service
    for (const route of gatewayConfig.routes) {
      const startTime = Date.now();
      let status = 'healthy';
      let error = null;
      
      try {
        await axios.get(`${route.target}/health`, { timeout: 5000 });
      } catch (err) {
        status = 'unhealthy';
        error = err.message;
      }
      
      const responseTime = Date.now() - startTime;
      
      services.push({
        name: route.target.split('//')[1] || route.target,
        url: route.target,
        status,
        response_time: responseTime,
        error
      });
    }
    
    const summary = {
      total: services.length,
      healthy: services.filter(s => s.status === 'healthy').length,
      unhealthy: services.filter(s => s.status === 'unhealthy').length
    };
    
    return {
      services,
      summary
    };
  });

}

module.exports = proxyRoutes;
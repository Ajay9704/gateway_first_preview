async function protectedRoutes(fastify, options) {
  
  // Protected route with API key authentication and rate limiting
  fastify.get('/secure-data', {
    preHandler: [fastify.authenticate, fastify.rateLimitCheck],
    schema: {
      description: 'Get secure data (requires API key)',
      tags: ['Protected'],
      security: [{ apiKey: [] }],
      headers: {
        type: 'object',
        properties: {
          'X-API-Key': { type: 'string', description: 'API Key for authentication' }
        },
        required: ['X-API-Key']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            user: {
              type: 'object',
              properties: {
                id: { type: 'number' },
                email: { type: 'string' },
                name: { type: 'string' },
                tenant_id: { type: 'number' }
              }
            },
            data: {
              type: 'object',
              properties: {
                secret: { type: 'string' },
                timestamp: { type: 'string' },
                permissions: { type: 'array', items: { type: 'string' } }
              }
            }
          }
        },
        401: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' }
          }
        },
        429: {
          type: 'object',
          properties: {
            error: { type: 'string' },
            message: { type: 'string' },
            details: {
              type: 'object',
              properties: {
                limit: { type: 'number' },
                current: { type: 'number' },
                resetTime: { type: 'number' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { user, apiKey } = request;
    
    return {
      message: 'Access granted to secure data',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenant_id: user.tenant_id
      },
      data: {
        secret: 'This is confidential information',
        timestamp: new Date().toISOString(),
        permissions: JSON.parse(apiKey.permissions || '[]')
      }
    };
  });

  // User profile endpoint
  fastify.get('/profile', {
    preHandler: [fastify.authenticate, fastify.rateLimitCheck],
    schema: {
      description: 'Get user profile',
      tags: ['Protected'],
      security: [{ apiKey: [] }],
      response: {
        200: {
          type: 'object',
          properties: {
            user: {
              type: 'object',
              properties: {
                id: { type: 'number' },
                email: { type: 'string' },
                name: { type: 'string' },
                tenant_id: { type: 'number' }
              }
            },
            api_key: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                permissions: { type: 'array', items: { type: 'string' } },
                rate_limit: { type: 'number' },
                last_used_at: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { user, apiKey } = request;
    
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenant_id: user.tenant_id
      },
      api_key: {
        name: apiKey.name,
        permissions: JSON.parse(apiKey.permissions || '[]'),
        rate_limit: apiKey.rate_limit,
        last_used_at: apiKey.last_used_at
      }
    };
  });

  // Usage statistics endpoint
  fastify.get('/usage', {
    preHandler: [fastify.authenticate, fastify.rateLimitCheck],
    schema: {
      description: 'Get API usage statistics',
      tags: ['Protected'],
      security: [{ apiKey: [] }],
      querystring: {
        type: 'object',
        properties: {
          days: { type: 'number', default: 7, minimum: 1, maximum: 30 }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            period: {
              type: 'object',
              properties: {
                start: { type: 'string' },
                end: { type: 'string' },
                days: { type: 'number' }
              }
            },
            stats: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  date: { type: 'string' },
                  requests: { type: 'number' },
                  avg_response_time: { type: 'number' },
                  errors: { type: 'number' }
                }
              }
            },
            totals: {
              type: 'object',
              properties: {
                total_requests: { type: 'number' },
                total_errors: { type: 'number' },
                avg_response_time: { type: 'number' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { user } = request;
    const days = request.query.days || 7;
    
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    try {
      const stats = await fastify.db.getUsageStats(
        user.tenant_id,
        startDate.toISOString(),
        endDate.toISOString()
      );

      const totals = stats.reduce((acc, day) => ({
        total_requests: acc.total_requests + parseInt(day.requests),
        total_errors: acc.total_errors + parseInt(day.errors),
        avg_response_time: (acc.avg_response_time + parseFloat(day.avg_response_time || 0)) / 2
      }), { total_requests: 0, total_errors: 0, avg_response_time: 0 });

      return {
        period: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
          days
        },
        stats: stats.map(day => ({
          date: day.date,
          requests: parseInt(day.requests),
          avg_response_time: parseFloat(day.avg_response_time || 0),
          errors: parseInt(day.errors)
        })),
        totals
      };
    } catch (error) {
      fastify.log.error('Failed to get usage stats:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve usage statistics'
      });
    }
  });

}

module.exports = protectedRoutes;
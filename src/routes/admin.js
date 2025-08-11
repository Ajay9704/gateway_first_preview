const crypto = require('crypto');

async function adminRoutes(fastify, options) {
  
  // Generate new API key
  fastify.post('/admin/api-keys', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Generate new API key (admin only)',
      tags: ['Admin'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string', description: 'Admin API Key' }
        },
        required: ['X-Admin-Key']
      },
      body: {
        type: 'object',
        required: ['user_id', 'name'],
        properties: {
          user_id: { type: 'number' },
          name: { type: 'string' },
          permissions: { 
            type: 'array', 
            items: { type: 'string' },
            default: ['read']
          },
          rate_limit: { type: 'number', default: 1000 },
          expires_in_days: { type: 'number', default: 365 }
        }
      },
      response: {
        201: {
          type: 'object',
          properties: {
            api_key: { type: 'string' },
            key_id: { type: 'number' },
            name: { type: 'string' },
            permissions: { type: 'array', items: { type: 'string' } },
            rate_limit: { type: 'number' },
            expires_at: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { user_id, name, permissions = ['read'], rate_limit = 1000, expires_in_days = 365 } = request.body;
    
    try {
      // Generate new API key
      const apiKey = fastify.auth.generateApiKey();
      const keyHash = fastify.auth.hashApiKey(apiKey);
      
      // Calculate expiration date
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expires_in_days);
      
      // Create key in database
      const keyData = await fastify.db.createApiKey({
        user_id,
        key_hash: keyHash,
        name,
        permissions,
        rate_limit
      });
      
      reply.code(201).send({
        api_key: apiKey, // Only returned once!
        key_id: keyData.id,
        name: keyData.name,
        permissions: JSON.parse(keyData.permissions),
        rate_limit: keyData.rate_limit,
        expires_at: keyData.expires_at
      });
      
    } catch (error) {
      fastify.log.error('Failed to create API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create API key'
      });
    }
  });

  // List all API keys
  fastify.get('/admin/api-keys', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'List all API keys (admin only)',
      tags: ['Admin'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      querystring: {
        type: 'object',
        properties: {
          tenant_id: { type: 'number' },
          active_only: { type: 'boolean', default: true }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            keys: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'number' },
                  name: { type: 'string' },
                  user_email: { type: 'string' },
                  tenant_id: { type: 'number' },
                  permissions: { type: 'array', items: { type: 'string' } },
                  rate_limit: { type: 'number' },
                  is_active: { type: 'boolean' },
                  last_used_at: { type: 'string' },
                  created_at: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { tenant_id, active_only = true } = request.query;
    
    try {
      let query = `
        SELECT ak.id, ak.name, ak.permissions, ak.rate_limit, ak.is_active, 
               ak.last_used_at, ak.created_at, u.email as user_email, u.tenant_id
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
      `;
      
      const params = [];
      const conditions = [];
      
      if (tenant_id) {
        conditions.push(`u.tenant_id = $${params.length + 1}`);
        params.push(tenant_id);
      }
      
      if (active_only) {
        conditions.push('ak.is_active = true');
      }
      
      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }
      
      query += ' ORDER BY ak.created_at DESC';
      
      const result = await fastify.db.pool.query(query, params);
      
      const keys = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        user_email: row.user_email,
        tenant_id: row.tenant_id,
        permissions: JSON.parse(row.permissions || '[]'),
        rate_limit: row.rate_limit,
        is_active: row.is_active,
        last_used_at: row.last_used_at,
        created_at: row.created_at
      }));
      
      return { keys };
      
    } catch (error) {
      fastify.log.error('Failed to list API keys:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve API keys'
      });
    }
  });

  // Revoke API key
  fastify.delete('/admin/api-keys/:keyId', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Revoke API key (admin only)',
      tags: ['Admin'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      params: {
        type: 'object',
        properties: {
          keyId: { type: 'number' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            key_id: { type: 'number' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { keyId } = request.params;
    
    try {
      const query = 'UPDATE api_keys SET is_active = false WHERE id = $1';
      await fastify.db.pool.query(query, [keyId]);
      
      return {
        message: 'API key revoked successfully',
        key_id: parseInt(keyId)
      };
      
    } catch (error) {
      fastify.log.error('Failed to revoke API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to revoke API key'
      });
    }
  });

  // Get system statistics
  fastify.get('/admin/stats', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Get system statistics (admin only)',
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
            overview: {
              type: 'object',
              properties: {
                total_users: { type: 'number' },
                total_tenants: { type: 'number' },
                active_api_keys: { type: 'number' },
                total_requests_today: { type: 'number' }
              }
            },
            top_tenants: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tenant_name: { type: 'string' },
                  requests_today: { type: 'number' },
                  active_keys: { type: 'number' }
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      // Get overview stats
      const overviewQueries = await Promise.all([
        fastify.db.pool.query('SELECT COUNT(*) as count FROM users WHERE is_active = true'),
        fastify.db.pool.query('SELECT COUNT(*) as count FROM tenants'),
        fastify.db.pool.query('SELECT COUNT(*) as count FROM api_keys WHERE is_active = true'),
        fastify.db.pool.query(`
          SELECT COUNT(*) as count FROM request_logs 
          WHERE created_at >= CURRENT_DATE
        `)
      ]);

      const overview = {
        total_users: parseInt(overviewQueries[0].rows[0].count),
        total_tenants: parseInt(overviewQueries[1].rows[0].count),
        active_api_keys: parseInt(overviewQueries[2].rows[0].count),
        total_requests_today: parseInt(overviewQueries[3].rows[0].count)
      };

      // Get top tenants by usage
      const topTenantsQuery = await fastify.db.pool.query(`
        SELECT 
          t.name as tenant_name,
          COUNT(rl.id) as requests_today,
          COUNT(DISTINCT ak.id) as active_keys
        FROM tenants t
        LEFT JOIN users u ON t.id = u.tenant_id
        LEFT JOIN api_keys ak ON u.id = ak.user_id AND ak.is_active = true
        LEFT JOIN request_logs rl ON ak.id = rl.api_key_id AND rl.created_at >= CURRENT_DATE
        GROUP BY t.id, t.name
        ORDER BY requests_today DESC
        LIMIT 10
      `);

      const top_tenants = topTenantsQuery.rows.map(row => ({
        tenant_name: row.tenant_name,
        requests_today: parseInt(row.requests_today),
        active_keys: parseInt(row.active_keys)
      }));

      return {
        overview,
        top_tenants
      };

    } catch (error) {
      fastify.log.error('Failed to get admin stats:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve statistics'
      });
    }
  });

}

module.exports = adminRoutes;
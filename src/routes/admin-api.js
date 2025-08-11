const crypto = require('crypto');
const jwt = require('jsonwebtoken');

async function adminApiRoutes(fastify, options) {
  
  // Admin authentication endpoint
  fastify.post('/api/v1/auth/login', {
    schema: {
      description: 'Admin login',
      tags: ['Auth'],
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' }
        }
      },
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
                role: { type: 'string' },
                tenant_id: { type: 'number' }
              }
            },
            token: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { email, password } = request.body;
    
    try {
      // Find user by email
      const userQuery = await fastify.db.pool.query(
        'SELECT * FROM users WHERE email = $1 AND is_active = true',
        [email]
      );
      
      if (userQuery.rows.length === 0) {
        return reply.code(401).send({
          error: 'Unauthorized',
          message: 'Invalid credentials'
        });
      }
      
      const user = userQuery.rows[0];
      
      // Verify password
      const bcrypt = require('bcryptjs');
      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      
      if (!isValidPassword) {
        return reply.code(401).send({
          error: 'Unauthorized',
          message: 'Invalid credentials'
        });
      }
      
      // Check if user has admin role
      if (user.role !== 'admin') {
        return reply.code(403).send({
          error: 'Forbidden',
          message: 'Admin access required'
        });
      }
      
      // Generate JWT token
      const token = jwt.sign(
        { 
          userId: user.id, 
          email: user.email, 
          role: user.role,
          tenantId: user.tenant_id 
        },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '24h' }
      );
      
      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          tenant_id: user.tenant_id
        },
        token
      };
      
    } catch (error) {
      fastify.log.error('Login failed:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Login failed'
      });
    }
  });

  // Get current user
  fastify.get('/api/v1/auth/me', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Get current user info',
      tags: ['Auth'],
      headers: {
        type: 'object',
        properties: {
          'Authorization': { type: 'string', description: 'Bearer token' }
        },
        required: ['Authorization']
      }
    }
  }, async (request, reply) => {
    return {
      id: request.user.userId,
      email: request.user.email,
      name: request.user.name || 'Admin User',
      role: request.user.role,
      tenant_id: request.user.tenantId
    };
  });

  // Logout endpoint
  fastify.post('/api/v1/auth/logout', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Logout user',
      tags: ['Auth']
    }
  }, async (request, reply) => {
    // In a real implementation, you might want to blacklist the token
    return { message: 'Logged out successfully' };
  });

  // Enhanced API Keys endpoints
  fastify.get('/api/v1/keys', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'List API keys',
      tags: ['API Keys']
    }
  }, async (request, reply) => {
    try {
      const query = `
        SELECT ak.*, u.email as user_email,
               COUNT(rl.id) as total_requests,
               COUNT(CASE WHEN rl.created_at >= CURRENT_DATE THEN 1 END) as requests_today,
               COUNT(CASE WHEN rl.created_at >= NOW() - INTERVAL '24 hours' THEN 1 END) as last_24h_requests
        FROM api_keys ak
        LEFT JOIN users u ON ak.user_id = u.id
        LEFT JOIN request_logs rl ON ak.id = rl.api_key_id
        WHERE ak.is_active = true
        GROUP BY ak.id, u.email
        ORDER BY ak.created_at DESC
      `;
      
      const result = await fastify.db.pool.query(query);
      
      const keys = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        key_hash: row.key_hash.substring(0, 8) + '...',
        permissions: JSON.parse(row.permissions || '[]'),
        rate_limit: row.rate_limit,
        ip_whitelist: JSON.parse(row.ip_whitelist || '[]'),
        is_active: row.is_active,
        expires_at: row.expires_at,
        last_used_at: row.last_used_at,
        created_at: row.created_at,
        usage_stats: {
          total_requests: parseInt(row.total_requests || 0),
          requests_today: parseInt(row.requests_today || 0),
          last_24h_requests: parseInt(row.last_24h_requests || 0)
        }
      }));
      
      return keys;
      
    } catch (error) {
      fastify.log.error('Failed to list API keys:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve API keys'
      });
    }
  });

  // Create API key
  fastify.post('/api/v1/keys', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Create new API key',
      tags: ['API Keys'],
      body: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          permissions: { type: 'array', items: { type: 'string' } },
          rate_limit: { type: 'number' },
          ip_whitelist: { type: 'array', items: { type: 'string' } },
          expires_at: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    const { name, permissions = [], rate_limit = 1000, ip_whitelist = [], expires_at } = request.body;
    
    try {
      // Generate new API key
      const apiKey = crypto.randomBytes(32).toString('hex');
      const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
      
      // Insert into database
      const insertQuery = `
        INSERT INTO api_keys (user_id, key_hash, name, permissions, rate_limit, ip_whitelist, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;
      
      const result = await fastify.db.pool.query(insertQuery, [
        request.user.userId,
        keyHash,
        name,
        JSON.stringify(permissions),
        rate_limit,
        JSON.stringify(ip_whitelist),
        expires_at || null
      ]);
      
      const keyData = result.rows[0];
      
      return {
        ...keyData,
        key: apiKey, // Only returned once
        permissions: JSON.parse(keyData.permissions),
        ip_whitelist: JSON.parse(keyData.ip_whitelist || '[]')
      };
      
    } catch (error) {
      fastify.log.error('Failed to create API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create API key'
      });
    }
  });

  // Update API key
  fastify.put('/api/v1/keys/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Update API key',
      tags: ['API Keys'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          permissions: { type: 'array', items: { type: 'string' } },
          rate_limit: { type: 'number' },
          ip_whitelist: { type: 'array', items: { type: 'string' } },
          is_active: { type: 'boolean' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const updates = request.body;
    
    try {
      const setParts = [];
      const values = [];
      let paramIndex = 1;
      
      Object.keys(updates).forEach(key => {
        if (key === 'permissions' || key === 'ip_whitelist') {
          setParts.push(`${key} = $${paramIndex}`);
          values.push(JSON.stringify(updates[key]));
        } else {
          setParts.push(`${key} = $${paramIndex}`);
          values.push(updates[key]);
        }
        paramIndex++;
      });
      
      values.push(id);
      
      const updateQuery = `
        UPDATE api_keys 
        SET ${setParts.join(', ')}, updated_at = NOW()
        WHERE id = $${paramIndex}
        RETURNING *
      `;
      
      const result = await fastify.db.pool.query(updateQuery, values);
      
      if (result.rows.length === 0) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'API key not found'
        });
      }
      
      const keyData = result.rows[0];
      
      return {
        ...keyData,
        permissions: JSON.parse(keyData.permissions || '[]'),
        ip_whitelist: JSON.parse(keyData.ip_whitelist || '[]')
      };
      
    } catch (error) {
      fastify.log.error('Failed to update API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update API key'
      });
    }
  });

  // Delete API key
  fastify.delete('/api/v1/keys/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Delete API key',
      tags: ['API Keys'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    
    try {
      const deleteQuery = 'DELETE FROM api_keys WHERE id = $1';
      const result = await fastify.db.pool.query(deleteQuery, [id]);
      
      if (result.rowCount === 0) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'API key not found'
        });
      }
      
      return { message: 'API key deleted successfully' };
      
    } catch (error) {
      fastify.log.error('Failed to delete API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete API key'
      });
    }
  });

  // Revoke API key
  fastify.post('/api/v1/keys/:id/revoke', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Revoke API key',
      tags: ['API Keys'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    
    try {
      const updateQuery = 'UPDATE api_keys SET is_active = false WHERE id = $1 RETURNING *';
      const result = await fastify.db.pool.query(updateQuery, [id]);
      
      if (result.rows.length === 0) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'API key not found'
        });
      }
      
      return { message: 'API key revoked successfully' };
      
    } catch (error) {
      fastify.log.error('Failed to revoke API key:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to revoke API key'
      });
    }
  });

  // Tenants endpoints
  fastify.get('/api/v1/tenants', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'List tenants',
      tags: ['Tenants']
    }
  }, async (request, reply) => {
    try {
      const query = `
        SELECT t.*,
               COUNT(DISTINCT u.id) as total_users,
               COUNT(DISTINCT ak.id) as total_api_keys,
               COUNT(rl.id) as total_requests
        FROM tenants t
        LEFT JOIN users u ON t.id = u.tenant_id
        LEFT JOIN api_keys ak ON u.id = ak.user_id AND ak.is_active = true
        LEFT JOIN request_logs rl ON ak.id = rl.api_key_id
        GROUP BY t.id
        ORDER BY t.created_at DESC
      `;
      
      const result = await fastify.db.pool.query(query);
      
      const tenants = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        plan: row.plan,
        settings: row.settings,
        created_at: row.created_at,
        updated_at: row.updated_at,
        stats: {
          total_users: parseInt(row.total_users || 0),
          total_api_keys: parseInt(row.total_api_keys || 0),
          total_requests: parseInt(row.total_requests || 0),
          active_users: parseInt(row.total_users || 0) // Simplified for now
        }
      }));
      
      return tenants;
      
    } catch (error) {
      fastify.log.error('Failed to list tenants:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve tenants'
      });
    }
  });

  // Create tenant
  fastify.post('/api/v1/tenants', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Create new tenant',
      tags: ['Tenants'],
      body: {
        type: 'object',
        required: ['name', 'slug'],
        properties: {
          name: { type: 'string' },
          slug: { type: 'string' },
          plan: { type: 'string' },
          settings: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    const { name, slug, plan = 'free', settings = {} } = request.body;
    
    try {
      const insertQuery = `
        INSERT INTO tenants (name, slug, plan, settings)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      
      const result = await fastify.db.pool.query(insertQuery, [
        name,
        slug,
        plan,
        JSON.stringify(settings)
      ]);
      
      return result.rows[0];
      
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        return reply.code(400).send({
          error: 'Bad Request',
          message: 'Tenant slug already exists'
        });
      }
      
      fastify.log.error('Failed to create tenant:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create tenant'
      });
    }
  });

  // Update tenant
  fastify.put('/api/v1/tenants/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Update tenant',
      tags: ['Tenants'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          slug: { type: 'string' },
          plan: { type: 'string' },
          settings: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const updates = request.body;
    
    try {
      const setParts = [];
      const values = [];
      let paramIndex = 1;
      
      Object.keys(updates).forEach(key => {
        if (key === 'settings') {
          setParts.push(`${key} = $${paramIndex}`);
          values.push(JSON.stringify(updates[key]));
        } else {
          setParts.push(`${key} = $${paramIndex}`);
          values.push(updates[key]);
        }
        paramIndex++;
      });
      
      values.push(id);
      
      const updateQuery = `
        UPDATE tenants 
        SET ${setParts.join(', ')}, updated_at = NOW()
        WHERE id = $${paramIndex}
        RETURNING *
      `;
      
      const result = await fastify.db.pool.query(updateQuery, values);
      
      if (result.rows.length === 0) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'Tenant not found'
        });
      }
      
      return result.rows[0];
      
    } catch (error) {
      fastify.log.error('Failed to update tenant:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update tenant'
      });
    }
  });

  // Delete tenant
  fastify.delete('/api/v1/tenants/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Delete tenant',
      tags: ['Tenants'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    
    try {
      const deleteQuery = 'DELETE FROM tenants WHERE id = $1';
      const result = await fastify.db.pool.query(deleteQuery, [id]);
      
      if (result.rowCount === 0) {
        return reply.code(404).send({
          error: 'Not Found',
          message: 'Tenant not found'
        });
      }
      
      return { message: 'Tenant deleted successfully' };
      
    } catch (error) {
      fastify.log.error('Failed to delete tenant:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete tenant'
      });
    }
  });

  // Webhook management endpoints
  fastify.get('/api/v1/webhooks', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'List webhooks with analytics',
      tags: ['Webhooks'],
      querystring: {
        type: 'object',
        properties: {
          include_analytics: { type: 'boolean', default: false },
          time_range: { type: 'string', enum: ['1h', '24h', '7d', '30d', '90d'], default: '7d' }
        }
      }
    }
  }, async (request, reply) => {
    const tenantId = request.user.tenantId;
    const { include_analytics, time_range } = request.query;

    try {
      if (include_analytics) {
        const webhooks = await fastify.webhooks.getAnalytics(tenantId, null, time_range);
        return { webhooks };
      } else {
        const result = await fastify.db.pool.query(
          `SELECT id, url, events, is_active, timeout, description, failure_count, 
                  last_failure_at, created_at 
           FROM webhooks WHERE tenant_id = $1 ORDER BY created_at DESC`,
          [tenantId]
        );
        return { webhooks: result.rows };
      }
    } catch (error) {
      fastify.log.error('Failed to list webhooks:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to list webhooks'
      });
    }
  });

  fastify.post('/api/v1/webhooks', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Create webhook',
      tags: ['Webhooks'],
      body: {
        type: 'object',
        required: ['url', 'events'],
        properties: {
          url: { type: 'string', format: 'uri' },
          events: { 
            type: 'array', 
            items: { 
              type: 'string',
              enum: [
                'rate_limit_exceeded', 'auth_failure', 'new_user_registered', 
                'api_key_created', 'api_key_revoked', 'service_error',
                'policy_violation', 'quota_exceeded', 'tenant_created',
                'billing_event', 'security_alert'
              ]
            }
          },
          secret: { type: 'string' },
          timeout: { type: 'number', minimum: 1000, maximum: 30000 },
          description: { type: 'string', maxLength: 500 }
        }
      }
    }
  }, async (request, reply) => {
    const { url, events, secret, timeout, description } = request.body;
    const tenantId = request.user.tenantId;

    try {
      const crypto = require('crypto');
      const webhookSecret = secret || crypto.randomBytes(32).toString('hex');
      
      const result = await fastify.db.pool.query(
        `INSERT INTO webhooks 
         (tenant_id, url, events, secret, timeout, description, failure_count, created_at) 
         VALUES ($1, $2, $3, $4, $5, $6, 0, NOW()) RETURNING *`,
        [tenantId, url, events, webhookSecret, timeout || 10000, description || '']
      );

      reply.code(201).send({
        id: result.rows[0].id,
        url: result.rows[0].url,
        events: result.rows[0].events,
        timeout: result.rows[0].timeout,
        description: result.rows[0].description,
        secret: webhookSecret, // Only returned once
        created_at: result.rows[0].created_at
      });
    } catch (error) {
      fastify.log.error('Failed to create webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create webhook'
      });
    }
  });

  fastify.get('/api/v1/webhooks/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Get webhook details',
      tags: ['Webhooks'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const tenantId = request.user.tenantId;

    try {
      const result = await fastify.db.pool.query(
        `SELECT id, url, events, is_active, timeout, description, failure_count, 
                last_failure_at, disabled_reason, created_at 
         FROM webhooks WHERE id = $1 AND tenant_id = $2`,
        [id, tenantId]
      );

      if (result.rows.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      return { webhook: result.rows[0] };
    } catch (error) {
      fastify.log.error('Failed to get webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get webhook'
      });
    }
  });

  fastify.put('/api/v1/webhooks/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Update webhook',
      tags: ['Webhooks'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      body: {
        type: 'object',
        properties: {
          url: { type: 'string', format: 'uri' },
          events: { 
            type: 'array', 
            items: { type: 'string' }
          },
          timeout: { type: 'number', minimum: 1000, maximum: 30000 },
          description: { type: 'string', maxLength: 500 },
          is_active: { type: 'boolean' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { url, events, timeout, description, is_active } = request.body;
    const tenantId = request.user.tenantId;

    try {
      // Check if webhook exists
      const existingResult = await fastify.db.pool.query(
        'SELECT id FROM webhooks WHERE id = $1 AND tenant_id = $2',
        [id, tenantId]
      );

      if (existingResult.rows.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      // Build update query dynamically
      const updates = [];
      const values = [];
      let paramCount = 1;

      if (url !== undefined) {
        updates.push(`url = $${paramCount++}`);
        values.push(url);
      }
      if (events !== undefined) {
        updates.push(`events = $${paramCount++}`);
        values.push(events);
      }
      if (timeout !== undefined) {
        updates.push(`timeout = $${paramCount++}`);
        values.push(timeout);
      }
      if (description !== undefined) {
        updates.push(`description = $${paramCount++}`);
        values.push(description);
      }
      if (is_active !== undefined) {
        updates.push(`is_active = $${paramCount++}`);
        values.push(is_active);
        if (is_active) {
          // Reset failure count when re-enabling
          updates.push(`failure_count = 0, disabled_reason = NULL`);
        }
      }

      if (updates.length === 0) {
        reply.code(400).send({ error: 'No fields to update' });
        return;
      }

      updates.push(`updated_at = NOW()`);
      values.push(id, tenantId);

      const query = `
        UPDATE webhooks 
        SET ${updates.join(', ')} 
        WHERE id = $${paramCount++} AND tenant_id = $${paramCount++}
        RETURNING id, url, events, is_active, timeout, description, updated_at
      `;

      const result = await fastify.db.pool.query(query, values);
      return { webhook: result.rows[0] };
    } catch (error) {
      fastify.log.error('Failed to update webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update webhook'
      });
    }
  });

  fastify.delete('/api/v1/webhooks/:id', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Delete webhook',
      tags: ['Webhooks'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const tenantId = request.user.tenantId;

    try {
      const result = await fastify.db.pool.query(
        'DELETE FROM webhooks WHERE id = $1 AND tenant_id = $2 RETURNING id',
        [id, tenantId]
      );

      if (result.rows.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      reply.code(204).send();
    } catch (error) {
      fastify.log.error('Failed to delete webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete webhook'
      });
    }
  });

  fastify.post('/api/v1/webhooks/:id/test', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Test webhook',
      tags: ['Webhooks'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      body: {
        type: 'object',
        properties: {
          custom_payload: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { custom_payload } = request.body;
    const tenantId = request.user.tenantId;

    try {
      const result = await fastify.db.pool.query(
        'SELECT * FROM webhooks WHERE id = $1 AND tenant_id = $2',
        [id, tenantId]
      );

      if (result.rows.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      const webhook = result.rows[0];
      const testResult = await fastify.webhooks.testWebhook(webhook, custom_payload);
      
      return testResult;
    } catch (error) {
      fastify.log.error('Failed to test webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to test webhook'
      });
    }
  });

  // Dashboard metrics endpoint
  fastify.get('/api/v1/analytics/dashboard', {
    preHandler: [fastify.authenticateJWT],
    schema: {
      description: 'Get dashboard metrics',
      tags: ['Analytics'],
      querystring: {
        type: 'object',
        properties: {
          period: { type: 'string', default: '24h' }
        }
      }
    }
  }, async (request, reply) => {
    const { period = '24h' } = request.query;
    
    try {
      // Calculate time range based on period
      let timeCondition = '';
      switch (period) {
        case '1h':
          timeCondition = "created_at >= NOW() - INTERVAL '1 hour'";
          break;
        case '24h':
          timeCondition = "created_at >= NOW() - INTERVAL '24 hours'";
          break;
        case '7d':
          timeCondition = "created_at >= NOW() - INTERVAL '7 days'";
          break;
        case '30d':
          timeCondition = "created_at >= NOW() - INTERVAL '30 days'";
          break;
        default:
          timeCondition = "created_at >= NOW() - INTERVAL '24 hours'";
      }
      
      // Get basic metrics
      const metricsQuery = `
        SELECT 
          COUNT(*) as total_requests,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as total_errors,
          AVG(response_time) as avg_response_time,
          COUNT(DISTINCT api_key_id) as active_api_keys
        FROM request_logs
        WHERE ${timeCondition}
      `;
      
      const metricsResult = await fastify.db.pool.query(metricsQuery);
      const metrics = metricsResult.rows[0];
      
      // Get recent activity (hourly breakdown)
      const activityQuery = `
        SELECT 
          DATE_TRUNC('hour', created_at) as timestamp,
          COUNT(*) as requests,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as errors,
          AVG(response_time) as response_time
        FROM request_logs
        WHERE ${timeCondition}
        GROUP BY DATE_TRUNC('hour', created_at)
        ORDER BY timestamp DESC
        LIMIT 24
      `;
      
      const activityResult = await fastify.db.pool.query(activityQuery);
      
      // Get top endpoints
      const endpointsQuery = `
        SELECT 
          endpoint,
          COUNT(*) as requests,
          AVG(response_time) as avg_response_time
        FROM request_logs
        WHERE ${timeCondition}
        GROUP BY endpoint
        ORDER BY requests DESC
        LIMIT 10
      `;
      
      const endpointsResult = await fastify.db.pool.query(endpointsQuery);
      
      return {
        total_requests: parseInt(metrics.total_requests || 0),
        total_errors: parseInt(metrics.total_errors || 0),
        avg_response_time: Math.round(parseFloat(metrics.avg_response_time || 0)),
        active_api_keys: parseInt(metrics.active_api_keys || 0),
        requests_per_second: Math.round(parseInt(metrics.total_requests || 0) / (period === '1h' ? 3600 : 86400)),
        error_rate: parseInt(metrics.total_requests) > 0 
          ? parseFloat(metrics.total_errors) / parseFloat(metrics.total_requests)
          : 0,
        uptime: 0.999, // Mock uptime - would be calculated from monitoring data
        top_endpoints: endpointsResult.rows.map(row => ({
          endpoint: row.endpoint,
          requests: parseInt(row.requests),
          avg_response_time: Math.round(parseFloat(row.avg_response_time || 0))
        })),
        recent_activity: activityResult.rows.map(row => ({
          timestamp: row.timestamp,
          requests: parseInt(row.requests),
          errors: parseInt(row.errors),
          response_time: Math.round(parseFloat(row.response_time || 0))
        }))
      };
      
    } catch (error) {
      fastify.log.error('Failed to get dashboard metrics:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve dashboard metrics'
      });
    }
  });

}

module.exports = adminApiRoutes;
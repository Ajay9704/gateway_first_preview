const fp = require('fastify-plugin');
const axios = require('axios');
const crypto = require('crypto');

async function webhooksPlugin(fastify, options) {
  
  // Webhook utilities
  fastify.decorate('webhooks', {
    // Trigger webhook events with enhanced event management
    async trigger(tenantId, event, data, options = {}) {
      try {
        // Get webhooks for this tenant and event
        const webhooks = await fastify.db.pool.query(
          'SELECT * FROM webhooks WHERE tenant_id = $1 AND $2 = ANY(events) AND is_active = true',
          [tenantId, event]
        );

        // Send to each webhook with retry logic
        const promises = webhooks.rows.map(webhook => 
          this.sendWithRetry(webhook, event, data, options)
        );

        await Promise.allSettled(promises);
      } catch (error) {
        fastify.log.error('Failed to trigger webhooks:', error);
      }
    },

    // Send webhook with retry logic and failure handling
    async sendWithRetry(webhook, event, data, options = {}) {
      const maxRetries = options.maxRetries || 3;
      const retryDelay = options.retryDelay || 1000;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const result = await this.send(webhook, event, data, attempt);
          
          // Log successful delivery
          await this.logDelivery(webhook.id, event, 'success', {
            attempt,
            status_code: result.status,
            response_time: result.responseTime
          });
          
          return result;
        } catch (error) {
          const isLastAttempt = attempt === maxRetries;
          
          // Log failed attempt
          await this.logDelivery(webhook.id, event, isLastAttempt ? 'failed' : 'retry', {
            attempt,
            error: error.message,
            status_code: error.response?.status
          });

          if (isLastAttempt) {
            // Final failure - could trigger alert or disable webhook
            await this.handleFinalFailure(webhook, event, error);
            throw error;
          }

          // Wait before retry with exponential backoff
          await this.delay(retryDelay * Math.pow(2, attempt - 1));
        }
      }
    },

    // Send individual webhook with enhanced tracking
    async send(webhook, event, data, attempt = 1) {
      const startTime = Date.now();
      
      try {
        const payload = {
          id: crypto.randomUUID(),
          event,
          timestamp: new Date().toISOString(),
          tenant_id: webhook.tenant_id,
          attempt,
          data
        };

        const signature = this.generateSignature(JSON.stringify(payload), webhook.secret);

        const response = await axios.post(webhook.url, payload, {
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Signature': signature,
            'X-Webhook-Event': event,
            'X-Webhook-ID': payload.id,
            'X-Webhook-Attempt': attempt.toString(),
            'User-Agent': 'Enterprise-API-Gateway-Webhook/1.0'
          },
          timeout: webhook.timeout || 10000,
          validateStatus: (status) => status >= 200 && status < 300
        });

        const responseTime = Date.now() - startTime;

        fastify.log.info('Webhook sent successfully:', {
          webhook_id: webhook.id,
          event,
          attempt,
          status: response.status,
          response_time: responseTime
        });

        return {
          status: response.status,
          responseTime,
          headers: response.headers
        };

      } catch (error) {
        const responseTime = Date.now() - startTime;
        
        fastify.log.error('Failed to send webhook:', {
          webhook_id: webhook.id,
          event,
          attempt,
          error: error.message,
          response_time: responseTime,
          status_code: error.response?.status
        });

        throw error;
      }
    },

    // Log webhook delivery attempts
    async logDelivery(webhookId, event, status, details = {}) {
      try {
        await fastify.db.pool.query(
          `INSERT INTO webhook_deliveries 
           (webhook_id, event, status, attempt, status_code, response_time, error_message, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
          [
            webhookId,
            event,
            status,
            details.attempt || 1,
            details.status_code || null,
            details.response_time || null,
            details.error || null
          ]
        );
      } catch (error) {
        fastify.log.error('Failed to log webhook delivery:', error);
      }
    },

    // Handle final webhook failure
    async handleFinalFailure(webhook, event, error) {
      try {
        // Update webhook failure count
        await fastify.db.pool.query(
          'UPDATE webhooks SET failure_count = failure_count + 1, last_failure_at = NOW() WHERE id = $1',
          [webhook.id]
        );

        // Disable webhook if too many failures
        const failureThreshold = 10;
        if (webhook.failure_count >= failureThreshold) {
          await fastify.db.pool.query(
            'UPDATE webhooks SET is_active = false, disabled_reason = $1 WHERE id = $2',
            ['Too many failures', webhook.id]
          );
          
          fastify.log.warn('Webhook disabled due to failures:', {
            webhook_id: webhook.id,
            failure_count: webhook.failure_count
          });
        }
      } catch (dbError) {
        fastify.log.error('Failed to handle webhook failure:', dbError);
      }
    },

    // Utility function for delays
    delay(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    },

    // Generate webhook signature
    generateSignature(payload, secret) {
      return 'sha256=' + crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');
    },

    // Verify webhook signature
    verifySignature(payload, signature, secret) {
      const expectedSignature = this.generateSignature(payload, secret);
      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    },

    // Get webhook analytics
    async getAnalytics(tenantId, webhookId = null, timeRange = '7d') {
      try {
        const timeCondition = this.getTimeCondition(timeRange);
        const webhookCondition = webhookId ? 'AND w.id = $3' : '';
        const params = webhookId ? [tenantId, timeCondition, webhookId] : [tenantId, timeCondition];

        const query = `
          SELECT 
            w.id,
            w.url,
            w.events,
            COUNT(wd.id) as total_deliveries,
            COUNT(CASE WHEN wd.status = 'success' THEN 1 END) as successful_deliveries,
            COUNT(CASE WHEN wd.status = 'failed' THEN 1 END) as failed_deliveries,
            AVG(wd.response_time) as avg_response_time,
            MAX(wd.created_at) as last_delivery_at
          FROM webhooks w
          LEFT JOIN webhook_deliveries wd ON w.id = wd.webhook_id 
            AND wd.created_at >= NOW() - INTERVAL '${timeCondition}'
          WHERE w.tenant_id = $1 ${webhookCondition}
          GROUP BY w.id, w.url, w.events
          ORDER BY w.created_at DESC
        `;

        const result = await fastify.db.pool.query(query, params);
        return result.rows;
      } catch (error) {
        fastify.log.error('Failed to get webhook analytics:', error);
        throw error;
      }
    },

    // Get time condition for analytics
    getTimeCondition(timeRange) {
      const ranges = {
        '1h': '1 hour',
        '24h': '24 hours',
        '7d': '7 days',
        '30d': '30 days',
        '90d': '90 days'
      };
      return ranges[timeRange] || '7 days';
    },

    // Test webhook connectivity
    async testWebhook(webhook, customPayload = null) {
      const testPayload = customPayload || {
        message: 'This is a test webhook',
        timestamp: new Date().toISOString(),
        test: true
      };

      try {
        const result = await this.send(webhook, 'test', testPayload);
        return {
          success: true,
          status: result.status,
          response_time: result.responseTime,
          message: 'Webhook test successful'
        };
      } catch (error) {
        return {
          success: false,
          error: error.message,
          status_code: error.response?.status,
          message: 'Webhook test failed'
        };
      }
    }
  });

  // Webhook management endpoints
  fastify.post('/webhooks', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Create webhook',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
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
    const tenantId = request.user.tenant_id;

    try {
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

  fastify.get('/webhooks', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'List webhooks with analytics',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
      querystring: {
        type: 'object',
        properties: {
          include_analytics: { type: 'boolean', default: false },
          time_range: { type: 'string', enum: ['1h', '24h', '7d', '30d', '90d'], default: '7d' }
        }
      }
    }
  }, async (request, reply) => {
    const tenantId = request.user.tenant_id;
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

  // Get single webhook with details
  fastify.get('/webhooks/:id', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Get webhook details',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          include_analytics: { type: 'boolean', default: false },
          time_range: { type: 'string', enum: ['1h', '24h', '7d', '30d', '90d'], default: '7d' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { include_analytics, time_range } = request.query;
    const tenantId = request.user.tenant_id;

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

      const webhook = result.rows[0];

      if (include_analytics) {
        const analytics = await fastify.webhooks.getAnalytics(tenantId, id, time_range);
        webhook.analytics = analytics[0] || {};
      }

      return { webhook };

    } catch (error) {
      fastify.log.error('Failed to get webhook:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get webhook'
      });
    }
  });

  // Update webhook
  fastify.put('/webhooks/:id', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Update webhook',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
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
          timeout: { type: 'number', minimum: 1000, maximum: 30000 },
          description: { type: 'string', maxLength: 500 },
          is_active: { type: 'boolean' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { url, events, timeout, description, is_active } = request.body;
    const tenantId = request.user.tenant_id;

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

  // Delete webhook
  fastify.delete('/webhooks/:id', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Delete webhook',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const tenantId = request.user.tenant_id;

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

  // Test webhook endpoint with enhanced testing
  fastify.post('/webhooks/:id/test', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Test webhook with custom payload',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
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
    const tenantId = request.user.tenant_id;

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

  // Get webhook delivery logs
  fastify.get('/webhooks/:id/deliveries', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Get webhook delivery history',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'number', minimum: 1, maximum: 100, default: 50 },
          offset: { type: 'number', minimum: 0, default: 0 },
          status: { type: 'string', enum: ['success', 'failed', 'retry'] }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { limit, offset, status } = request.query;
    const tenantId = request.user.tenant_id;

    try {
      // Verify webhook belongs to tenant
      const webhookResult = await fastify.db.pool.query(
        'SELECT id FROM webhooks WHERE id = $1 AND tenant_id = $2',
        [id, tenantId]
      );

      if (webhookResult.rows.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      // Build query with optional status filter
      let query = `
        SELECT id, event, status, attempt, status_code, response_time, 
               error_message, created_at
        FROM webhook_deliveries 
        WHERE webhook_id = $1
      `;
      const params = [id];

      if (status) {
        query += ` AND status = $${params.length + 1}`;
        params.push(status);
      }

      query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);

      const result = await fastify.db.pool.query(query, params);

      // Get total count for pagination
      let countQuery = 'SELECT COUNT(*) FROM webhook_deliveries WHERE webhook_id = $1';
      const countParams = [id];
      
      if (status) {
        countQuery += ` AND status = $2`;
        countParams.push(status);
      }

      const countResult = await fastify.db.pool.query(countQuery, countParams);
      const total = parseInt(countResult.rows[0].count);

      return {
        deliveries: result.rows,
        pagination: {
          total,
          limit,
          offset,
          has_more: offset + limit < total
        }
      };

    } catch (error) {
      fastify.log.error('Failed to get webhook deliveries:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get webhook deliveries'
      });
    }
  });

  // Get webhook analytics
  fastify.get('/webhooks/:id/analytics', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Get webhook analytics',
      tags: ['Webhooks'],
      security: [{ apiKey: [] }],
      params: {
        type: 'object',
        properties: {
          id: { type: 'number' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          time_range: { type: 'string', enum: ['1h', '24h', '7d', '30d', '90d'], default: '7d' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params;
    const { time_range } = request.query;
    const tenantId = request.user.tenant_id;

    try {
      const analytics = await fastify.webhooks.getAnalytics(tenantId, id, time_range);
      
      if (analytics.length === 0) {
        reply.code(404).send({ error: 'Webhook not found' });
        return;
      }

      return { analytics: analytics[0] };

    } catch (error) {
      fastify.log.error('Failed to get webhook analytics:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get webhook analytics'
      });
    }
  });

  fastify.log.info('Webhooks plugin registered successfully');
}

module.exports = fp(webhooksPlugin);
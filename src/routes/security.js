const { z } = require('zod');

// Validation schemas
const ipFilterSchema = z.object({
  ip_address: z.string().min(1),
  description: z.string().optional(),
  tenant_id: z.number().optional()
});

const securitySettingsSchema = z.object({
  ip_whitelist_enabled: z.boolean().optional(),
  ip_blacklist_enabled: z.boolean().optional(),
  request_validation_enabled: z.boolean().optional(),
  attack_detection_enabled: z.boolean().optional(),
  max_request_size: z.number().min(1024).max(10485760).optional(), // 1KB to 10MB
  max_query_params: z.number().min(1).max(1000).optional(),
  rate_limit_per_ip: z.number().min(1).optional(),
  failed_login_threshold: z.number().min(1).max(20).optional(),
  lockout_duration_minutes: z.number().min(1).max(1440).optional(), // 1 minute to 24 hours
  password_min_length: z.number().min(6).max(128).optional(),
  password_require_special: z.boolean().optional(),
  session_timeout_minutes: z.number().min(5).max(10080).optional(), // 5 minutes to 1 week
  require_mfa: z.boolean().optional(),
  allowed_origins: z.array(z.string()).optional(),
  blocked_user_agents: z.array(z.string()).optional()
});

const gdprRequestSchema = z.object({
  request_type: z.enum(['export', 'delete', 'rectify', 'restrict']),
  user_id: z.number().optional(),
  email: z.string().email(),
  request_details: z.object({}).optional()
});

async function securityRoutes(fastify, options) {
  
  // IP Whitelist Management
  fastify.get('/ip-whitelist', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'ip_whitelist')]
  }, async (request, reply) => {
    try {
      const { tenant_id } = request.query;
      
      let query = `
        SELECT iw.*, u.email as created_by_email
        FROM ip_whitelist iw
        LEFT JOIN users u ON iw.created_by = u.id
        WHERE 1=1
      `;
      const params = [];
      
      if (tenant_id) {
        query += ` AND iw.tenant_id = $1`;
        params.push(tenant_id);
      }
      
      query += ` ORDER BY iw.created_at DESC`;
      
      const result = await fastify.db.query(query, params);
      
      reply.send({
        success: true,
        data: result.rows
      });
      
    } catch (error) {
      fastify.log.error('Failed to get IP whitelist:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve IP whitelist'
      });
    }
  });

  fastify.post('/ip-whitelist', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('create', 'ip_whitelist')],
    schema: {
      body: ipFilterSchema
    }
  }, async (request, reply) => {
    try {
      const { ip_address, description, tenant_id } = request.body;
      
      // Validate IP address format
      if (!fastify.security.isIPInList(ip_address.split('/')[0], [ip_address.split('/')[0]])) {
        reply.code(400).send({
          error: 'Bad Request',
          message: 'Invalid IP address format'
        });
        return;
      }
      
      const result = await fastify.db.query(`
        INSERT INTO ip_whitelist (ip_address, description, tenant_id, created_by)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `, [ip_address, description, tenant_id, request.user.id]);
      
      reply.code(201).send({
        success: true,
        data: result.rows[0]
      });
      
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        reply.code(409).send({
          error: 'Conflict',
          message: 'IP address already exists in whitelist'
        });
      } else {
        fastify.log.error('Failed to create IP whitelist entry:', error);
        reply.code(500).send({
          error: 'Internal Server Error',
          message: 'Failed to create IP whitelist entry'
        });
      }
    }
  });

  fastify.delete('/ip-whitelist/:id', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('delete', 'ip_whitelist')]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      
      const result = await fastify.db.query(`
        DELETE FROM ip_whitelist WHERE id = $1 RETURNING *
      `, [id]);
      
      if (result.rows.length === 0) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'IP whitelist entry not found'
        });
        return;
      }
      
      reply.send({
        success: true,
        message: 'IP whitelist entry deleted successfully'
      });
      
    } catch (error) {
      fastify.log.error('Failed to delete IP whitelist entry:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete IP whitelist entry'
      });
    }
  });

  // IP Blacklist Management
  fastify.get('/ip-blacklist', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'ip_blacklist')]
  }, async (request, reply) => {
    try {
      const result = await fastify.db.query(`
        SELECT ib.*, u.email as created_by_email
        FROM ip_blacklist ib
        LEFT JOIN users u ON ib.created_by = u.id
        WHERE ib.is_active = true
        ORDER BY ib.created_at DESC
      `);
      
      reply.send({
        success: true,
        data: result.rows
      });
      
    } catch (error) {
      fastify.log.error('Failed to get IP blacklist:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve IP blacklist'
      });
    }
  });

  fastify.post('/ip-blacklist', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('create', 'ip_blacklist')],
    schema: {
      body: z.object({
        ip_address: z.string().min(1),
        reason: z.string().optional(),
        expires_at: z.string().datetime().optional()
      })
    }
  }, async (request, reply) => {
    try {
      const { ip_address, reason, expires_at } = request.body;
      
      const result = await fastify.db.query(`
        INSERT INTO ip_blacklist (ip_address, reason, expires_at, created_by)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `, [ip_address, reason, expires_at, request.user.id]);
      
      reply.code(201).send({
        success: true,
        data: result.rows[0]
      });
      
    } catch (error) {
      fastify.log.error('Failed to create IP blacklist entry:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create IP blacklist entry'
      });
    }
  });

  fastify.delete('/ip-blacklist/:id', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('delete', 'ip_blacklist')]
  }, async (request, reply) => {
    try {
      const { id } = request.params;
      
      const result = await fastify.db.query(`
        UPDATE ip_blacklist SET is_active = false WHERE id = $1 RETURNING *
      `, [id]);
      
      if (result.rows.length === 0) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'IP blacklist entry not found'
        });
        return;
      }
      
      reply.send({
        success: true,
        message: 'IP blacklist entry removed successfully'
      });
      
    } catch (error) {
      fastify.log.error('Failed to remove IP blacklist entry:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to remove IP blacklist entry'
      });
    }
  });

  // Security Settings Management
  fastify.get('/security-settings/:tenant_id', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'security_settings')]
  }, async (request, reply) => {
    try {
      const { tenant_id } = request.params;
      
      const result = await fastify.db.query(`
        SELECT * FROM security_settings WHERE tenant_id = $1
      `, [tenant_id]);
      
      if (result.rows.length === 0) {
        // Create default settings if none exist
        const defaultSettings = await fastify.db.query(`
          INSERT INTO security_settings (tenant_id) VALUES ($1) RETURNING *
        `, [tenant_id]);
        
        reply.send({
          success: true,
          data: defaultSettings.rows[0]
        });
      } else {
        reply.send({
          success: true,
          data: result.rows[0]
        });
      }
      
    } catch (error) {
      fastify.log.error('Failed to get security settings:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve security settings'
      });
    }
  });

  fastify.put('/security-settings/:tenant_id', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('update', 'security_settings')],
    schema: {
      body: securitySettingsSchema
    }
  }, async (request, reply) => {
    try {
      const { tenant_id } = request.params;
      const settings = request.body;
      
      // Build dynamic update query
      const updateFields = [];
      const params = [tenant_id];
      let paramCount = 1;
      
      for (const [key, value] of Object.entries(settings)) {
        if (value !== undefined) {
          paramCount++;
          updateFields.push(`${key} = $${paramCount}`);
          params.push(value);
        }
      }
      
      if (updateFields.length === 0) {
        reply.code(400).send({
          error: 'Bad Request',
          message: 'No valid fields to update'
        });
        return;
      }
      
      const query = `
        UPDATE security_settings 
        SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
        WHERE tenant_id = $1
        RETURNING *
      `;
      
      const result = await fastify.db.query(query, params);
      
      if (result.rows.length === 0) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Security settings not found for tenant'
        });
        return;
      }
      
      reply.send({
        success: true,
        data: result.rows[0]
      });
      
    } catch (error) {
      fastify.log.error('Failed to update security settings:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update security settings'
      });
    }
  });

  // Audit Logs
  fastify.get('/audit-logs', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'audit_logs')]
  }, async (request, reply) => {
    try {
      const {
        user_id,
        action_type,
        resource_type,
        tenant_id,
        start_date,
        end_date,
        limit = 100,
        offset = 0
      } = request.query;
      
      const logs = await fastify.auditLog.getAuditLogs({
        user_id,
        action_type,
        resource_type,
        tenant_id,
        start_date,
        end_date,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      
      reply.send({
        success: true,
        data: logs
      });
      
    } catch (error) {
      fastify.log.error('Failed to get audit logs:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve audit logs'
      });
    }
  });

  // Security Events
  fastify.get('/security-events', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'security_events')]
  }, async (request, reply) => {
    try {
      const {
        event_type,
        severity,
        user_id,
        tenant_id,
        start_date,
        end_date,
        limit = 100,
        offset = 0
      } = request.query;
      
      const events = await fastify.auditLog.getSecurityEvents({
        event_type,
        severity,
        user_id,
        tenant_id,
        start_date,
        end_date,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });
      
      reply.send({
        success: true,
        data: events
      });
      
    } catch (error) {
      fastify.log.error('Failed to get security events:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve security events'
      });
    }
  });

  // GDPR Data Export
  fastify.post('/gdpr/export', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('create', 'gdpr_export')],
    schema: {
      body: z.object({
        user_id: z.number().optional(),
        email: z.string().email()
      })
    }
  }, async (request, reply) => {
    try {
      const { user_id, email } = request.body;
      
      // Find user if only email provided
      let targetUserId = user_id;
      if (!targetUserId) {
        const userResult = await fastify.db.query(`
          SELECT id FROM users WHERE email = $1
        `, [email]);
        
        if (userResult.rows.length === 0) {
          reply.code(404).send({
            error: 'Not Found',
            message: 'User not found'
          });
          return;
        }
        
        targetUserId = userResult.rows[0].id;
      }
      
      // Export user data
      const exportData = await fastify.gdpr.exportUserData(targetUserId, request.user.id);
      
      reply.send({
        success: true,
        data: exportData
      });
      
    } catch (error) {
      fastify.log.error('Failed to export user data:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to export user data'
      });
    }
  });

  // GDPR Data Deletion
  fastify.post('/gdpr/delete', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('create', 'gdpr_deletion')],
    schema: {
      body: z.object({
        user_id: z.number().optional(),
        email: z.string().email(),
        anonymize: z.boolean().default(true),
        delete_api_keys: z.boolean().default(true),
        delete_logs: z.boolean().default(false),
        retain_billing: z.boolean().default(true)
      })
    }
  }, async (request, reply) => {
    try {
      const { user_id, email, anonymize, delete_api_keys, delete_logs, retain_billing } = request.body;
      
      // Find user if only email provided
      let targetUserId = user_id;
      if (!targetUserId) {
        const userResult = await fastify.db.query(`
          SELECT id FROM users WHERE email = $1
        `, [email]);
        
        if (userResult.rows.length === 0) {
          reply.code(404).send({
            error: 'Not Found',
            message: 'User not found'
          });
          return;
        }
        
        targetUserId = userResult.rows[0].id;
      }
      
      // Delete user data
      const deletionResult = await fastify.gdpr.deleteUserData(targetUserId, request.user.id, {
        anonymize,
        deleteApiKeys: delete_api_keys,
        deleteLogs: delete_logs,
        retainBilling: retain_billing
      });
      
      reply.send({
        success: true,
        data: deletionResult
      });
      
    } catch (error) {
      fastify.log.error('Failed to delete user data:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete user data'
      });
    }
  });

  // GDPR Compliance Report
  fastify.get('/gdpr/compliance-report', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'gdpr_report')]
  }, async (request, reply) => {
    try {
      const report = await fastify.gdpr.generateComplianceReport();
      
      reply.send({
        success: true,
        data: report
      });
      
    } catch (error) {
      fastify.log.error('Failed to generate compliance report:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to generate compliance report'
      });
    }
  });

  // Data Cleanup
  fastify.post('/data-cleanup', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('create', 'data_cleanup')]
  }, async (request, reply) => {
    try {
      const cleanupResult = await fastify.gdpr.cleanupOldData();
      
      reply.send({
        success: true,
        data: cleanupResult
      });
      
    } catch (error) {
      fastify.log.error('Failed to cleanup old data:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to cleanup old data'
      });
    }
  });

  // Security Dashboard Summary
  fastify.get('/security-summary', {
    preHandler: [fastify.authenticateAdmin, fastify.logAdminAction('view', 'security_summary')]
  }, async (request, reply) => {
    try {
      // Get security metrics
      const securityEvents = await fastify.db.query(`
        SELECT 
          severity,
          COUNT(*) as count
        FROM security_events 
        WHERE created_at >= NOW() - INTERVAL '24 hours'
        GROUP BY severity
      `);

      const ipFilters = await fastify.db.query(`
        SELECT 
          'whitelist' as type,
          COUNT(*) as count
        FROM ip_whitelist 
        WHERE is_active = true
        UNION ALL
        SELECT 
          'blacklist' as type,
          COUNT(*) as count
        FROM ip_blacklist 
        WHERE is_active = true
      `);

      const recentAuditLogs = await fastify.db.query(`
        SELECT COUNT(*) as count
        FROM audit_logs 
        WHERE created_at >= NOW() - INTERVAL '24 hours'
      `);

      const gdprRequests = await fastify.db.query(`
        SELECT 
          status,
          COUNT(*) as count
        FROM gdpr_requests 
        WHERE created_at >= NOW() - INTERVAL '30 days'
        GROUP BY status
      `);

      reply.send({
        success: true,
        data: {
          security_events_24h: securityEvents.rows,
          ip_filters: ipFilters.rows,
          audit_logs_24h: parseInt(recentAuditLogs.rows[0].count),
          gdpr_requests_30d: gdprRequests.rows,
          last_updated: new Date().toISOString()
        }
      });
      
    } catch (error) {
      fastify.log.error('Failed to get security summary:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve security summary'
      });
    }
  });
}

module.exports = securityRoutes;
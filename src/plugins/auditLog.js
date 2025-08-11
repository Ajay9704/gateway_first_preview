const fp = require('fastify-plugin');

async function auditLogPlugin(fastify, options) {
  
  // Audit logging utilities
  fastify.decorate('auditLog', {
    
    // Log administrative actions
    async logAdminAction(actionData) {
      try {
        const {
          user_id,
          action_type,
          resource_type,
          resource_id,
          details = {},
          ip_address,
          user_agent,
          tenant_id
        } = actionData;

        const logEntry = {
          user_id,
          action_type,
          resource_type,
          resource_id,
          details: JSON.stringify(details),
          ip_address,
          user_agent,
          tenant_id,
          timestamp: new Date()
        };

        await fastify.db.query(`
          INSERT INTO audit_logs (
            user_id, action_type, resource_type, resource_id, 
            details, ip_address, user_agent, tenant_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [
          logEntry.user_id,
          logEntry.action_type,
          logEntry.resource_type,
          logEntry.resource_id,
          logEntry.details,
          logEntry.ip_address,
          logEntry.user_agent,
          logEntry.tenant_id,
          logEntry.timestamp
        ]);

        // Also log to application logs for immediate visibility
        fastify.log.info('Admin action logged', {
          user_id: logEntry.user_id,
          action: logEntry.action_type,
          resource: `${logEntry.resource_type}:${logEntry.resource_id}`,
          ip: logEntry.ip_address
        });

      } catch (error) {
        fastify.log.error('Failed to log admin action:', error);
        // Don't throw error to avoid breaking the main operation
      }
    },

    // Log security events
    async logSecurityEvent(eventData) {
      try {
        const {
          event_type,
          user_id,
          ip_address,
          details = {},
          severity = 'medium',
          tenant_id
        } = eventData;

        const logEntry = {
          event_type,
          user_id,
          ip_address,
          details: JSON.stringify(details),
          severity,
          tenant_id,
          timestamp: new Date()
        };

        await fastify.db.query(`
          INSERT INTO security_events (
            event_type, user_id, ip_address, details, 
            severity, tenant_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          logEntry.event_type,
          logEntry.user_id,
          logEntry.ip_address,
          logEntry.details,
          logEntry.severity,
          logEntry.tenant_id,
          logEntry.timestamp
        ]);

        // Log high severity events immediately
        if (severity === 'high' || severity === 'critical') {
          fastify.log.warn('Security event detected', {
            event: logEntry.event_type,
            user_id: logEntry.user_id,
            ip: logEntry.ip_address,
            severity: logEntry.severity,
            details: details
          });
        }

      } catch (error) {
        fastify.log.error('Failed to log security event:', error);
      }
    },

    // Log data access events (for GDPR compliance)
    async logDataAccess(accessData) {
      try {
        const {
          user_id,
          accessed_user_id,
          data_type,
          access_type, // 'read', 'export', 'delete', 'modify'
          details = {},
          ip_address,
          tenant_id
        } = accessData;

        const logEntry = {
          user_id,
          accessed_user_id,
          data_type,
          access_type,
          details: JSON.stringify(details),
          ip_address,
          tenant_id,
          timestamp: new Date()
        };

        await fastify.db.query(`
          INSERT INTO data_access_logs (
            user_id, accessed_user_id, data_type, access_type,
            details, ip_address, tenant_id, created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
          logEntry.user_id,
          logEntry.accessed_user_id,
          logEntry.data_type,
          logEntry.access_type,
          logEntry.details,
          logEntry.ip_address,
          logEntry.tenant_id,
          logEntry.timestamp
        ]);

      } catch (error) {
        fastify.log.error('Failed to log data access:', error);
      }
    },

    // Get audit logs with filtering
    async getAuditLogs(filters = {}) {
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
        } = filters;

        let query = `
          SELECT 
            al.*,
            u.email as user_email,
            u.name as user_name
          FROM audit_logs al
          LEFT JOIN users u ON al.user_id = u.id
          WHERE 1=1
        `;
        const params = [];
        let paramCount = 0;

        if (user_id) {
          paramCount++;
          query += ` AND al.user_id = $${paramCount}`;
          params.push(user_id);
        }

        if (action_type) {
          paramCount++;
          query += ` AND al.action_type = $${paramCount}`;
          params.push(action_type);
        }

        if (resource_type) {
          paramCount++;
          query += ` AND al.resource_type = $${paramCount}`;
          params.push(resource_type);
        }

        if (tenant_id) {
          paramCount++;
          query += ` AND al.tenant_id = $${paramCount}`;
          params.push(tenant_id);
        }

        if (start_date) {
          paramCount++;
          query += ` AND al.created_at >= $${paramCount}`;
          params.push(start_date);
        }

        if (end_date) {
          paramCount++;
          query += ` AND al.created_at <= $${paramCount}`;
          params.push(end_date);
        }

        query += ` ORDER BY al.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        params.push(limit, offset);

        const result = await fastify.db.query(query, params);
        
        return result.rows.map(row => ({
          ...row,
          details: JSON.parse(row.details || '{}')
        }));

      } catch (error) {
        fastify.log.error('Failed to get audit logs:', error);
        throw error;
      }
    },

    // Get security events with filtering
    async getSecurityEvents(filters = {}) {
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
        } = filters;

        let query = `
          SELECT 
            se.*,
            u.email as user_email,
            u.name as user_name
          FROM security_events se
          LEFT JOIN users u ON se.user_id = u.id
          WHERE 1=1
        `;
        const params = [];
        let paramCount = 0;

        if (event_type) {
          paramCount++;
          query += ` AND se.event_type = $${paramCount}`;
          params.push(event_type);
        }

        if (severity) {
          paramCount++;
          query += ` AND se.severity = $${paramCount}`;
          params.push(severity);
        }

        if (user_id) {
          paramCount++;
          query += ` AND se.user_id = $${paramCount}`;
          params.push(user_id);
        }

        if (tenant_id) {
          paramCount++;
          query += ` AND se.tenant_id = $${paramCount}`;
          params.push(tenant_id);
        }

        if (start_date) {
          paramCount++;
          query += ` AND se.created_at >= $${paramCount}`;
          params.push(start_date);
        }

        if (end_date) {
          paramCount++;
          query += ` AND se.created_at <= $${paramCount}`;
          params.push(end_date);
        }

        query += ` ORDER BY se.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        params.push(limit, offset);

        const result = await fastify.db.query(query, params);
        
        return result.rows.map(row => ({
          ...row,
          details: JSON.parse(row.details || '{}')
        }));

      } catch (error) {
        fastify.log.error('Failed to get security events:', error);
        throw error;
      }
    }
  });

  // Middleware to automatically log admin actions
  fastify.decorate('logAdminAction', (actionType, resourceType) => {
    return async function(request, reply) {
      // Store original send method
      const originalSend = reply.send;
      
      // Override send method to log after successful response
      reply.send = function(payload) {
        // Only log if response is successful (2xx status codes)
        if (reply.statusCode >= 200 && reply.statusCode < 300) {
          // Log asynchronously to avoid blocking response
          setImmediate(async () => {
            try {
              await fastify.auditLog.logAdminAction({
                user_id: request.user?.id,
                action_type: actionType,
                resource_type: resourceType,
                resource_id: request.params?.id || request.body?.id,
                details: {
                  method: request.method,
                  url: request.url,
                  body: request.method !== 'GET' ? request.body : undefined,
                  query: request.query
                },
                ip_address: request.ip,
                user_agent: request.headers['user-agent'],
                tenant_id: request.user?.tenant_id
              });
            } catch (error) {
              fastify.log.error('Failed to log admin action:', error);
            }
          });
        }
        
        // Call original send method
        return originalSend.call(this, payload);
      };
    };
  });

  fastify.log.info('Audit log plugin registered successfully');
}

module.exports = fp(auditLogPlugin);
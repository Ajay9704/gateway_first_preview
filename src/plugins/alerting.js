const fp = require('fastify-plugin');

async function alertingPlugin(fastify, options) {
  // Configuration
  const config = {
    checkInterval: options.checkInterval || 60000, // 1 minute
    maxIncidents: options.maxIncidents || 100,
    notificationRetries: options.notificationRetries || 3,
    ...options
  };

  // Alert rule evaluation engine
  class AlertEngine {
    constructor() {
      this.activeRules = new Map();
      this.activeIncidents = new Map();
      this.notificationQueue = [];
    }

    async loadAlertRules() {
      try {
        const query = `
          SELECT * FROM alert_rules 
          WHERE is_active = true
          ORDER BY tenant_id, created_at
        `;
        
        const result = await fastify.db.query(query);
        
        // Clear existing rules
        this.activeRules.clear();
        
        // Load active rules
        for (const rule of result.rows) {
          this.activeRules.set(rule.id, {
            ...rule,
            notification_channels: typeof rule.notification_channels === 'string' 
              ? JSON.parse(rule.notification_channels) 
              : rule.notification_channels
          });
        }

        fastify.log.info(`Loaded ${this.activeRules.size} active alert rules`);
      } catch (error) {
        fastify.log.error('Failed to load alert rules:', error);
      }
    }

    async evaluateRules() {
      const now = new Date();
      
      for (const [ruleId, rule] of this.activeRules.entries()) {
        try {
          const metricValue = await this.getMetricValue(rule);
          const shouldTrigger = this.evaluateCondition(rule, metricValue);
          
          if (shouldTrigger) {
            await this.triggerAlert(rule, metricValue, now);
          } else {
            await this.resolveAlert(rule, now);
          }
        } catch (error) {
          fastify.log.error(`Failed to evaluate rule ${ruleId}:`, error);
        }
      }
    }

    async getMetricValue(rule) {
      const windowStart = new Date(Date.now() - rule.window_minutes * 60 * 1000);
      
      switch (rule.metric_name) {
        case 'response_time':
          return this.getAverageResponseTime(rule.tenant_id, windowStart);
        case 'error_rate':
          return this.getErrorRate(rule.tenant_id, windowStart);
        case 'request_count':
          return this.getRequestCount(rule.tenant_id, windowStart);
        default:
          throw new Error(`Unknown metric: ${rule.metric_name}`);
      }
    }

    async getAverageResponseTime(tenantId, windowStart) {
      const query = `
        SELECT AVG(avg_response_time) as avg_response_time
        FROM metrics_aggregates 
        WHERE tenant_id = $1 AND created_at >= $2
      `;
      
      const result = await fastify.db.query(query, [tenantId, windowStart]);
      return parseFloat(result.rows[0]?.avg_response_time) || 0;
    }

    async getErrorRate(tenantId, windowStart) {
      const query = `
        SELECT 
          SUM(error_requests) as total_errors,
          SUM(total_requests) as total_requests
        FROM metrics_aggregates 
        WHERE tenant_id = $1 AND created_at >= $2
      `;
      
      const result = await fastify.db.query(query, [tenantId, windowStart]);
      const row = result.rows[0];
      
      if (!row || !row.total_requests || row.total_requests === 0) {
        return 0;
      }
      
      return (row.total_errors / row.total_requests) * 100;
    }

    async getRequestCount(tenantId, windowStart) {
      const query = `
        SELECT SUM(total_requests) as total_requests
        FROM metrics_aggregates 
        WHERE tenant_id = $1 AND created_at >= $2
      `;
      
      const result = await fastify.db.query(query, [tenantId, windowStart]);
      return parseInt(result.rows[0]?.total_requests) || 0;
    }

    evaluateCondition(rule, value) {
      switch (rule.condition) {
        case 'gt':
          return value > rule.threshold;
        case 'gte':
          return value >= rule.threshold;
        case 'lt':
          return value < rule.threshold;
        case 'lte':
          return value <= rule.threshold;
        case 'eq':
          return value === rule.threshold;
        default:
          return false;
      }
    }

    async triggerAlert(rule, triggerValue, timestamp) {
      const incidentKey = `${rule.tenant_id}:${rule.id}`;
      
      // Check if incident already exists
      if (this.activeIncidents.has(incidentKey)) {
        return; // Already triggered
      }

      try {
        // Create incident in database
        const incidentQuery = `
          INSERT INTO alert_incidents (
            alert_rule_id, tenant_id, status, triggered_at, trigger_value, message
          ) VALUES ($1, $2, 'open', $3, $4, $5)
          RETURNING id
        `;
        
        const message = `Alert "${rule.name}" triggered: ${rule.metric_name} is ${triggerValue} (threshold: ${rule.threshold})`;
        
        const incidentResult = await fastify.db.query(incidentQuery, [
          rule.id,
          rule.tenant_id,
          timestamp,
          triggerValue,
          message
        ]);
        
        const incidentId = incidentResult.rows[0].id;
        
        // Store in memory
        this.activeIncidents.set(incidentKey, {
          id: incidentId,
          rule,
          triggered_at: timestamp,
          trigger_value: triggerValue,
          message
        });

        // Queue notifications
        for (const channel of rule.notification_channels) {
          this.notificationQueue.push({
            incident_id: incidentId,
            rule,
            channel,
            message,
            trigger_value: triggerValue,
            attempt: 0
          });
        }

        fastify.log.warn(`Alert triggered: ${rule.name} (${rule.metric_name}: ${triggerValue})`);
      } catch (error) {
        fastify.log.error('Failed to trigger alert:', error);
      }
    }

    async resolveAlert(rule, timestamp) {
      const incidentKey = `${rule.tenant_id}:${rule.id}`;
      const incident = this.activeIncidents.get(incidentKey);
      
      if (!incident) {
        return; // No active incident
      }

      try {
        // Update incident in database
        await fastify.db.query(`
          UPDATE alert_incidents 
          SET status = 'resolved', resolved_at = $1
          WHERE id = $2
        `, [timestamp, incident.id]);

        // Remove from memory
        this.activeIncidents.delete(incidentKey);

        fastify.log.info(`Alert resolved: ${rule.name}`);
      } catch (error) {
        fastify.log.error('Failed to resolve alert:', error);
      }
    }

    async processNotifications() {
      while (this.notificationQueue.length > 0) {
        const notification = this.notificationQueue.shift();
        
        try {
          await this.sendNotification(notification);
        } catch (error) {
          fastify.log.error('Failed to send notification:', error);
          
          // Retry logic
          if (notification.attempt < config.notificationRetries) {
            notification.attempt++;
            this.notificationQueue.push(notification);
          }
        }
      }
    }

    async sendNotification(notification) {
      const { channel, rule, message, trigger_value } = notification;
      
      switch (channel) {
        case 'email':
          await this.sendEmailNotification(rule, message, trigger_value);
          break;
        case 'webhook':
          await this.sendWebhookNotification(rule, message, trigger_value);
          break;
        case 'slack':
          await this.sendSlackNotification(rule, message, trigger_value);
          break;
        default:
          fastify.log.warn(`Unknown notification channel: ${channel}`);
      }
    }

    async sendEmailNotification(rule, message, triggerValue) {
      // Email notification implementation
      // This would integrate with an email service like SendGrid, SES, etc.
      fastify.log.info(`Email notification: ${message}`);
      
      // Placeholder for actual email sending
      if (fastify.emailService) {
        await fastify.emailService.send({
          to: rule.notification_email || 'admin@example.com',
          subject: `Alert: ${rule.name}`,
          body: `
            Alert Details:
            - Rule: ${rule.name}
            - Metric: ${rule.metric_name}
            - Current Value: ${triggerValue}
            - Threshold: ${rule.threshold}
            - Severity: ${rule.severity}
            - Time: ${new Date().toISOString()}
            
            Description: ${rule.description}
          `
        });
      }
    }

    async sendWebhookNotification(rule, message, triggerValue) {
      // Webhook notification implementation
      if (rule.webhook_url) {
        const payload = {
          alert_rule: rule.name,
          metric_name: rule.metric_name,
          current_value: triggerValue,
          threshold: rule.threshold,
          severity: rule.severity,
          message,
          timestamp: new Date().toISOString()
        };

        // This would make an HTTP request to the webhook URL
        fastify.log.info(`Webhook notification to ${rule.webhook_url}:`, payload);
      }
    }

    async sendSlackNotification(rule, message, triggerValue) {
      // Slack notification implementation
      fastify.log.info(`Slack notification: ${message}`);
      
      // Placeholder for actual Slack integration
      if (fastify.slackService) {
        await fastify.slackService.send({
          channel: rule.slack_channel || '#alerts',
          text: message,
          attachments: [{
            color: rule.severity === 'critical' ? 'danger' : 'warning',
            fields: [
              { title: 'Metric', value: rule.metric_name, short: true },
              { title: 'Current Value', value: triggerValue.toString(), short: true },
              { title: 'Threshold', value: rule.threshold.toString(), short: true },
              { title: 'Severity', value: rule.severity, short: true }
            ]
          }]
        });
      }
    }

    getActiveIncidents() {
      return Array.from(this.activeIncidents.values());
    }

    async getIncidentHistory(tenantId, limit = 50) {
      const query = `
        SELECT 
          ai.*,
          ar.name as rule_name,
          ar.metric_name,
          ar.threshold,
          ar.severity
        FROM alert_incidents ai
        JOIN alert_rules ar ON ai.alert_rule_id = ar.id
        WHERE ai.tenant_id = $1
        ORDER BY ai.triggered_at DESC
        LIMIT $2
      `;
      
      const result = await fastify.db.query(query, [tenantId, limit]);
      return result.rows;
    }
  }

  // Performance monitoring with response time tracking
  class PerformanceMonitor {
    constructor() {
      this.responseTimeThresholds = {
        fast: 200,    // < 200ms
        normal: 1000, // 200ms - 1s
        slow: 5000,   // 1s - 5s
        // > 5s is considered very slow
      };
    }

    categorizeResponseTime(responseTime) {
      if (responseTime < this.responseTimeThresholds.fast) {
        return 'fast';
      } else if (responseTime < this.responseTimeThresholds.normal) {
        return 'normal';
      } else if (responseTime < this.responseTimeThresholds.slow) {
        return 'slow';
      } else {
        return 'very_slow';
      }
    }

    async getPerformanceMetrics(tenantId, timeRange = '24h') {
      const now = new Date();
      let startDate;
      
      switch (timeRange) {
        case '1h':
          startDate = new Date(now.getTime() - 60 * 60 * 1000);
          break;
        case '24h':
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case '7d':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      }

      const query = `
        SELECT 
          endpoint,
          method,
          AVG(response_time) as avg_response_time,
          MIN(response_time) as min_response_time,
          MAX(response_time) as max_response_time,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY response_time) as p50_response_time,
          PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time) as p95_response_time,
          PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY response_time) as p99_response_time,
          COUNT(*) as total_requests,
          COUNT(*) FILTER (WHERE response_time < 200) as fast_requests,
          COUNT(*) FILTER (WHERE response_time >= 200 AND response_time < 1000) as normal_requests,
          COUNT(*) FILTER (WHERE response_time >= 1000 AND response_time < 5000) as slow_requests,
          COUNT(*) FILTER (WHERE response_time >= 5000) as very_slow_requests
        FROM request_logs rl
        JOIN api_keys ak ON rl.api_key_id = ak.id
        WHERE ak.tenant_id = $1 AND rl.created_at >= $2
        GROUP BY endpoint, method
        ORDER BY avg_response_time DESC
      `;
      
      const result = await fastify.db.query(query, [tenantId, startDate]);
      
      return result.rows.map(row => ({
        ...row,
        performance_distribution: {
          fast: parseInt(row.fast_requests),
          normal: parseInt(row.normal_requests),
          slow: parseInt(row.slow_requests),
          very_slow: parseInt(row.very_slow_requests)
        }
      }));
    }

    async getSlowQueries(tenantId, threshold = 1000, limit = 20) {
      const query = `
        SELECT 
          endpoint,
          method,
          response_time,
          status_code,
          created_at,
          ip_address,
          user_agent
        FROM request_logs rl
        JOIN api_keys ak ON rl.api_key_id = ak.id
        WHERE ak.tenant_id = $1 
          AND response_time > $2
          AND created_at >= CURRENT_DATE - INTERVAL '24 hours'
        ORDER BY response_time DESC
        LIMIT $3
      `;
      
      const result = await fastify.db.query(query, [tenantId, threshold, limit]);
      return result.rows;
    }
  }

  // Initialize components
  const alertEngine = new AlertEngine();
  const performanceMonitor = new PerformanceMonitor();

  // Load alert rules on startup
  await alertEngine.loadAlertRules();

  // Decorate fastify with alerting functionality
  fastify.decorate('alerting', {
    engine: alertEngine,
    performance: performanceMonitor,
    
    async reloadRules() {
      await alertEngine.loadAlertRules();
    },

    async getActiveIncidents() {
      return alertEngine.getActiveIncidents();
    },

    async getIncidentHistory(tenantId, limit) {
      return alertEngine.getIncidentHistory(tenantId, limit);
    },

    async getPerformanceMetrics(tenantId, timeRange) {
      return performanceMonitor.getPerformanceMetrics(tenantId, timeRange);
    },

    async getSlowQueries(tenantId, threshold, limit) {
      return performanceMonitor.getSlowQueries(tenantId, threshold, limit);
    },

    async acknowledgeIncident(incidentId, userId) {
      await fastify.db.query(`
        UPDATE alert_incidents 
        SET status = 'acknowledged', acknowledged_by = $1, acknowledged_at = NOW()
        WHERE id = $2
      `, [userId, incidentId]);
    }
  });

  // Set up periodic rule evaluation
  const evaluationInterval = setInterval(async () => {
    await alertEngine.evaluateRules();
    await alertEngine.processNotifications();
  }, config.checkInterval);

  // Cleanup on close
  fastify.addHook('onClose', async () => {
    clearInterval(evaluationInterval);
  });

  fastify.log.info('Alerting plugin registered successfully');
}

module.exports = fp(alertingPlugin);
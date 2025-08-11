const { validateInput } = require('../utils/validation');

async function analyticsRoutes(fastify, options) {
  // Get dashboard metrics
  fastify.get('/analytics/dashboard', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          time_range: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { time_range = '24h' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const metrics = await fastify.analytics.getDashboardMetrics(tenantId, time_range);
      
      reply.send({
        success: true,
        data: metrics
      });
    } catch (error) {
      fastify.log.error('Failed to get dashboard metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve dashboard metrics',
        message: error.message
      });
    }
  });

  // Get API key specific metrics
  fastify.get('/analytics/api-keys/:apiKeyId', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      params: {
        type: 'object',
        required: ['apiKeyId'],
        properties: {
          apiKeyId: { type: 'integer' }
        }
      },
      querystring: {
        type: 'object',
        properties: {
          time_range: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { apiKeyId } = request.params;
      const { time_range = '24h' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      // Verify API key belongs to tenant
      const apiKey = await fastify.db.query(
        'SELECT id FROM api_keys WHERE id = $1 AND tenant_id = $2',
        [apiKeyId, tenantId]
      );

      if (apiKey.rows.length === 0) {
        return reply.code(404).send({
          error: 'API key not found'
        });
      }

      const metrics = await fastify.analytics.getApiKeyMetrics(tenantId, apiKeyId, time_range);
      
      reply.send({
        success: true,
        data: metrics
      });
    } catch (error) {
      fastify.log.error('Failed to get API key metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve API key metrics',
        message: error.message
      });
    }
  });

  // Get real-time metrics
  fastify.get('/analytics/realtime', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])]
  }, async (request, reply) => {
    try {
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const realtimeMetrics = fastify.analytics.getAllRealtimeMetrics();
      
      // Filter metrics for the current tenant
      const tenantMetrics = Object.entries(realtimeMetrics)
        .filter(([key]) => key.startsWith(`${tenantId}:`))
        .reduce((acc, [key, value]) => {
          acc[key] = value;
          return acc;
        }, {});

      reply.send({
        success: true,
        data: tenantMetrics,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      fastify.log.error('Failed to get real-time metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve real-time metrics',
        message: error.message
      });
    }
  });

  // Get performance metrics
  fastify.get('/analytics/performance', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          time_range: { 
            type: 'string', 
            enum: ['1h', '24h', '7d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { time_range = '24h' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.alerting) {
        return reply.code(503).send({
          error: 'Performance monitoring service not available'
        });
      }

      const performanceMetrics = await fastify.alerting.getPerformanceMetrics(tenantId, time_range);
      
      reply.send({
        success: true,
        data: performanceMetrics,
        time_range
      });
    } catch (error) {
      fastify.log.error('Failed to get performance metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve performance metrics',
        message: error.message
      });
    }
  });

  // Get slow queries
  fastify.get('/analytics/slow-queries', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          threshold: { type: 'integer', minimum: 100, default: 1000 },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { threshold = 1000, limit = 20 } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.alerting) {
        return reply.code(503).send({
          error: 'Performance monitoring service not available'
        });
      }

      const slowQueries = await fastify.alerting.getSlowQueries(tenantId, threshold, limit);
      
      reply.send({
        success: true,
        data: slowQueries,
        threshold,
        limit
      });
    } catch (error) {
      fastify.log.error('Failed to get slow queries:', error);
      reply.code(500).send({
        error: 'Failed to retrieve slow queries',
        message: error.message
      });
    }
  });

  // Get alert incidents
  fastify.get('/analytics/alerts', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          status: { 
            type: 'string', 
            enum: ['open', 'acknowledged', 'resolved']
          },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { limit = 50 } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.alerting) {
        return reply.code(503).send({
          error: 'Alerting service not available'
        });
      }

      const incidents = await fastify.alerting.getIncidentHistory(tenantId, limit);
      
      reply.send({
        success: true,
        data: incidents
      });
    } catch (error) {
      fastify.log.error('Failed to get alert incidents:', error);
      reply.code(500).send({
        error: 'Failed to retrieve alert incidents',
        message: error.message
      });
    }
  });

  // Acknowledge alert incident
  fastify.post('/analytics/alerts/:incidentId/acknowledge', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      params: {
        type: 'object',
        required: ['incidentId'],
        properties: {
          incidentId: { type: 'integer' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { incidentId } = request.params;
      const userId = request.user.id;
      const tenantId = request.user.tenant_id;

      if (!fastify.alerting) {
        return reply.code(503).send({
          error: 'Alerting service not available'
        });
      }

      // Verify incident belongs to tenant
      const incident = await fastify.db.query(
        'SELECT id FROM alert_incidents WHERE id = $1 AND tenant_id = $2',
        [incidentId, tenantId]
      );

      if (incident.rows.length === 0) {
        return reply.code(404).send({
          error: 'Alert incident not found'
        });
      }

      await fastify.alerting.acknowledgeIncident(incidentId, userId);
      
      reply.send({
        success: true,
        message: 'Alert incident acknowledged'
      });
    } catch (error) {
      fastify.log.error('Failed to acknowledge alert incident:', error);
      reply.code(500).send({
        error: 'Failed to acknowledge alert incident',
        message: error.message
      });
    }
  });

  // Get detailed metrics with time series data
  fastify.get('/analytics/metrics', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          start_date: { type: 'string', format: 'date-time' },
          end_date: { type: 'string', format: 'date-time' },
          granularity: { 
            type: 'string', 
            enum: ['minute', 'hour', 'day'],
            default: 'hour'
          }
        },
        required: ['start_date', 'end_date']
      }
    }
  }, async (request, reply) => {
    try {
      const { start_date, end_date, granularity = 'hour' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const metrics = await fastify.analytics.getTimeSeriesMetrics(
        tenantId, 
        start_date, 
        end_date, 
        granularity
      );
      
      reply.send(metrics);
    } catch (error) {
      fastify.log.error('Failed to get time series metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve time series metrics',
        message: error.message
      });
    }
  });

  // Get response time metrics with percentiles
  fastify.get('/analytics/response-times', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          start_date: { type: 'string', format: 'date-time' },
          end_date: { type: 'string', format: 'date-time' },
          granularity: { 
            type: 'string', 
            enum: ['minute', 'hour', 'day'],
            default: 'hour'
          },
          endpoint: { type: 'string' }
        },
        required: ['start_date', 'end_date']
      }
    }
  }, async (request, reply) => {
    try {
      const { start_date, end_date, granularity = 'hour', endpoint } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const responseTimeMetrics = await fastify.analytics.getResponseTimeMetrics(
        tenantId, 
        start_date, 
        end_date, 
        granularity,
        endpoint
      );
      
      reply.send(responseTimeMetrics);
    } catch (error) {
      fastify.log.error('Failed to get response time metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve response time metrics',
        message: error.message
      });
    }
  });

  // Get top endpoints
  fastify.get('/analytics/endpoints', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          period: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          },
          limit: { type: 'integer', minimum: 1, maximum: 100, default: 10 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { period = '24h', limit = 10 } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const topEndpoints = await fastify.analytics.getTopEndpoints(tenantId, period, limit);
      
      reply.send(topEndpoints);
    } catch (error) {
      fastify.log.error('Failed to get top endpoints:', error);
      reply.code(500).send({
        error: 'Failed to retrieve top endpoints',
        message: error.message
      });
    }
  });

  // Get error analysis
  fastify.get('/analytics/errors', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          period: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { period = '24h' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const errorAnalysis = await fastify.analytics.getErrorAnalysis(tenantId, period);
      
      reply.send(errorAnalysis);
    } catch (error) {
      fastify.log.error('Failed to get error analysis:', error);
      reply.code(500).send({
        error: 'Failed to retrieve error analysis',
        message: error.message
      });
    }
  });

  // Get tenant-specific metrics
  fastify.get('/analytics/tenant-metrics', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          period: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          },
          tenant_id: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { period = '24h', tenant_id } = request.query;
      const userTenantId = request.user.tenant_id;
      const targetTenantId = tenant_id || userTenantId;

      // Only allow access to own tenant data unless admin
      if (request.user.role !== 'admin' && targetTenantId !== userTenantId) {
        return reply.code(403).send({
          error: 'Access denied to tenant data'
        });
      }

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const tenantMetrics = await fastify.analytics.getTenantMetrics(targetTenantId, period);
      
      reply.send(tenantMetrics);
    } catch (error) {
      fastify.log.error('Failed to get tenant metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve tenant metrics',
        message: error.message
      });
    }
  });

  // Get all tenants metrics (admin only)
  fastify.get('/analytics/all-tenants-metrics', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          period: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { period = '24h' } = request.query;

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const allTenantsMetrics = await fastify.analytics.getAllTenantsMetrics(period);
      
      reply.send(allTenantsMetrics);
    } catch (error) {
      fastify.log.error('Failed to get all tenants metrics:', error);
      reply.code(500).send({
        error: 'Failed to retrieve all tenants metrics',
        message: error.message
      });
    }
  });

  // Export analytics report
  fastify.get('/analytics/export', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          start_date: { type: 'string', format: 'date-time' },
          end_date: { type: 'string', format: 'date-time' },
          format: { 
            type: 'string', 
            enum: ['csv', 'pdf'],
            default: 'csv'
          },
          includeMetrics: { 
            type: 'array',
            items: { type: 'string' }
          },
          groupBy: { 
            type: 'string', 
            enum: ['hour', 'day', 'week'],
            default: 'day'
          },
          tenantId: { type: 'string' }
        },
        required: ['start_date', 'end_date']
      }
    }
  }, async (request, reply) => {
    try {
      const { 
        start_date, 
        end_date, 
        format = 'csv',
        includeMetrics = ['requests', 'errors', 'response_time'],
        groupBy = 'day',
        tenantId
      } = request.query;
      
      const userTenantId = request.user.tenant_id;
      const targetTenantId = tenantId || userTenantId;

      // Only allow access to own tenant data unless admin
      if (request.user.role !== 'admin' && targetTenantId !== userTenantId) {
        return reply.code(403).send({
          error: 'Access denied to tenant data'
        });
      }

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      const reportData = await fastify.analytics.generateReport(
        targetTenantId,
        start_date,
        end_date,
        {
          format,
          includeMetrics,
          groupBy
        }
      );

      // Set appropriate headers for file download
      const filename = `analytics-report-${start_date.split('T')[0]}-to-${end_date.split('T')[0]}.${format}`;
      
      reply.header('Content-Disposition', `attachment; filename="${filename}"`);
      
      if (format === 'csv') {
        reply.type('text/csv');
      } else if (format === 'pdf') {
        reply.type('application/pdf');
      }

      reply.send(reportData);
    } catch (error) {
      fastify.log.error('Failed to export analytics report:', error);
      reply.code(500).send({
        error: 'Failed to export analytics report',
        message: error.message
      });
    }
  });

  // Email analytics report
  fastify.post('/analytics/email-report', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin', 'user'])],
    schema: {
      body: {
        type: 'object',
        required: ['startDate', 'endDate', 'emailTo'],
        properties: {
          startDate: { type: 'string', format: 'date-time' },
          endDate: { type: 'string', format: 'date-time' },
          emailTo: { type: 'string', format: 'email' },
          format: { 
            type: 'string', 
            enum: ['csv', 'pdf'],
            default: 'csv'
          },
          includeMetrics: { 
            type: 'array',
            items: { type: 'string' }
          },
          groupBy: { 
            type: 'string', 
            enum: ['hour', 'day', 'week'],
            default: 'day'
          },
          tenantId: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { 
        startDate, 
        endDate, 
        emailTo,
        format = 'csv',
        includeMetrics = ['requests', 'errors', 'response_time'],
        groupBy = 'day',
        tenantId
      } = request.body;
      
      const userTenantId = request.user.tenant_id;
      const targetTenantId = tenantId || userTenantId;

      // Only allow access to own tenant data unless admin
      if (request.user.role !== 'admin' && targetTenantId !== userTenantId) {
        return reply.code(403).send({
          error: 'Access denied to tenant data'
        });
      }

      if (!fastify.analytics) {
        return reply.code(503).send({
          error: 'Analytics service not available'
        });
      }

      await fastify.analytics.emailReport(
        targetTenantId,
        startDate,
        endDate,
        emailTo,
        {
          format,
          includeMetrics,
          groupBy
        }
      );

      reply.send({
        success: true,
        message: `Report sent to ${emailTo}`
      });
    } catch (error) {
      fastify.log.error('Failed to email analytics report:', error);
      reply.code(500).send({
        error: 'Failed to email analytics report',
        message: error.message
      });
    }
  });

  // Get analytics summary for admin dashboard
  fastify.get('/analytics/summary', {
    preHandler: [fastify.authenticate, fastify.authorize(['admin'])],
    schema: {
      querystring: {
        type: 'object',
        properties: {
          time_range: { 
            type: 'string', 
            enum: ['1h', '24h', '7d', '30d'],
            default: '24h'
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { time_range = '24h' } = request.query;
      const tenantId = request.user.tenant_id;

      if (!fastify.analytics || !fastify.alerting) {
        return reply.code(503).send({
          error: 'Analytics or alerting service not available'
        });
      }

      // Get dashboard metrics
      const dashboardMetrics = await fastify.analytics.getDashboardMetrics(tenantId, time_range);
      
      // Get active incidents
      const activeIncidents = await fastify.alerting.getActiveIncidents();
      const tenantIncidents = activeIncidents.filter(incident => 
        incident.rule.tenant_id === tenantId
      );

      // Get performance overview
      const performanceMetrics = await fastify.alerting.getPerformanceMetrics(tenantId, time_range);
      
      // Calculate performance summary
      const totalRequests = performanceMetrics.reduce((sum, metric) => sum + metric.total_requests, 0);
      const avgResponseTime = performanceMetrics.length > 0 
        ? performanceMetrics.reduce((sum, metric) => sum + metric.avg_response_time, 0) / performanceMetrics.length
        : 0;

      reply.send({
        success: true,
        data: {
          dashboard_metrics: dashboardMetrics,
          active_incidents: tenantIncidents,
          performance_summary: {
            total_requests: totalRequests,
            avg_response_time: avgResponseTime,
            endpoints_count: performanceMetrics.length
          },
          time_range,
          generated_at: new Date().toISOString()
        }
      });
    } catch (error) {
      fastify.log.error('Failed to get analytics summary:', error);
      reply.code(500).send({
        error: 'Failed to retrieve analytics summary',
        message: error.message
      });
    }
  });

  // WebSocket endpoint for real-time metrics streaming
  fastify.register(async function (fastify) {
    fastify.get('/ws/analytics', { websocket: true }, (connection, request) => {
      const tenantId = request.user?.tenant_id;
      
      if (!tenantId) {
        connection.socket.close(1008, 'Authentication required');
        return;
      }

      fastify.log.info(`Analytics WebSocket connected for tenant ${tenantId}`);

      // Send connection status
      connection.socket.send(JSON.stringify({
        type: 'connection_status',
        data: { connected: true },
        timestamp: new Date().toISOString()
      }));

      // Send initial metrics
      if (fastify.analytics) {
        const realtimeMetrics = fastify.analytics.getAllRealtimeMetrics();
        const tenantMetrics = Object.entries(realtimeMetrics)
          .filter(([key]) => key.startsWith(`${tenantId}:`))
          .reduce((acc, [key, value]) => {
            acc[key] = value;
            return acc;
          }, {});

        connection.socket.send(JSON.stringify({
          type: 'initial_metrics',
          data: tenantMetrics,
          timestamp: new Date().toISOString()
        }));
      }

      // Set up periodic updates
      const updateInterval = setInterval(() => {
        if (connection.socket.readyState === 1 && fastify.analytics) {
          // Generate sample real-time metrics for demo
          const currentTime = new Date().toISOString();
          const sampleMetrics = {
            timestamp: currentTime,
            requests: Math.floor(Math.random() * 100) + 50,
            errors: Math.floor(Math.random() * 10),
            response_time: Math.floor(Math.random() * 200) + 100
          };

          connection.socket.send(JSON.stringify({
            type: 'metrics_update',
            data: sampleMetrics,
            timestamp: currentTime
          }));
        }
      }, 5000); // Update every 5 seconds

      connection.socket.on('close', () => {
        clearInterval(updateInterval);
        fastify.log.info(`Analytics WebSocket disconnected for tenant ${tenantId}`);
      });

      connection.socket.on('error', (error) => {
        fastify.log.error('Analytics WebSocket error:', error);
        clearInterval(updateInterval);
      });
    });
  });
}

module.exports = analyticsRoutes;
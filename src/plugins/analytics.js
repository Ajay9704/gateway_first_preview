const fp = require('fastify-plugin');

async function analyticsPlugin(fastify, options) {
  // In-memory storage for real-time metrics aggregation
  const metricsBuffer = new Map();
  const alertBuffer = new Map();
  
  // Configuration
  const config = {
    aggregationInterval: options.aggregationInterval || 60000, // 1 minute
    bufferSize: options.bufferSize || 1000,
    retentionDays: options.retentionDays || 90,
    ...options
  };

  // Real-time metrics aggregation engine
  class MetricsAggregator {
    constructor() {
      this.hourlyMetrics = new Map();
      this.dailyMetrics = new Map();
      this.realtimeMetrics = new Map();
    }

    recordMetric(tenantId, apiKeyId, endpoint, method, data) {
      const now = new Date();
      const hourKey = `${tenantId}:${apiKeyId}:${endpoint}:${method}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
      const dayKey = `${tenantId}:${apiKeyId}:${endpoint}:${method}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
      const realtimeKey = `${tenantId}:${apiKeyId}`;

      // Update hourly metrics
      if (!this.hourlyMetrics.has(hourKey)) {
        this.hourlyMetrics.set(hourKey, {
          tenant_id: tenantId,
          api_key_id: apiKeyId,
          endpoint,
          method,
          date: now.toISOString().split('T')[0],
          hour: now.getHours(),
          total_requests: 0,
          successful_requests: 0,
          error_requests: 0,
          total_response_time: 0,
          min_response_time: Infinity,
          max_response_time: 0,
          total_bytes_in: 0,
          total_bytes_out: 0,
          unique_ips: new Set(),
          status_codes: new Map()
        });
      }

      const hourlyMetric = this.hourlyMetrics.get(hourKey);
      hourlyMetric.total_requests++;
      
      if (data.status_code >= 200 && data.status_code < 400) {
        hourlyMetric.successful_requests++;
      } else if (data.status_code >= 400) {
        hourlyMetric.error_requests++;
      }

      hourlyMetric.total_response_time += data.response_time;
      hourlyMetric.min_response_time = Math.min(hourlyMetric.min_response_time, data.response_time);
      hourlyMetric.max_response_time = Math.max(hourlyMetric.max_response_time, data.response_time);
      hourlyMetric.total_bytes_in += data.request_size || 0;
      hourlyMetric.total_bytes_out += data.response_size || 0;
      
      if (data.ip_address) {
        hourlyMetric.unique_ips.add(data.ip_address);
      }

      // Track status codes
      const statusCount = hourlyMetric.status_codes.get(data.status_code) || 0;
      hourlyMetric.status_codes.set(data.status_code, statusCount + 1);

      // Update daily metrics (similar logic)
      if (!this.dailyMetrics.has(dayKey)) {
        this.dailyMetrics.set(dayKey, {
          tenant_id: tenantId,
          api_key_id: apiKeyId,
          endpoint,
          method,
          date: now.toISOString().split('T')[0],
          total_requests: 0,
          successful_requests: 0,
          error_requests: 0,
          total_response_time: 0,
          min_response_time: Infinity,
          max_response_time: 0,
          total_bytes_in: 0,
          total_bytes_out: 0,
          unique_ips: new Set(),
          status_codes: new Map()
        });
      }

      const dailyMetric = this.dailyMetrics.get(dayKey);
      dailyMetric.total_requests++;
      
      if (data.status_code >= 200 && data.status_code < 400) {
        dailyMetric.successful_requests++;
      } else if (data.status_code >= 400) {
        dailyMetric.error_requests++;
      }

      dailyMetric.total_response_time += data.response_time;
      dailyMetric.min_response_time = Math.min(dailyMetric.min_response_time, data.response_time);
      dailyMetric.max_response_time = Math.max(dailyMetric.max_response_time, data.response_time);
      dailyMetric.total_bytes_in += data.request_size || 0;
      dailyMetric.total_bytes_out += data.response_size || 0;
      
      if (data.ip_address) {
        dailyMetric.unique_ips.add(data.ip_address);
      }

      const dailyStatusCount = dailyMetric.status_codes.get(data.status_code) || 0;
      dailyMetric.status_codes.set(data.status_code, dailyStatusCount + 1);

      // Update real-time metrics for dashboard
      if (!this.realtimeMetrics.has(realtimeKey)) {
        this.realtimeMetrics.set(realtimeKey, {
          tenant_id: tenantId,
          api_key_id: apiKeyId,
          last_5_minutes: [],
          current_minute: {
            requests: 0,
            errors: 0,
            total_response_time: 0,
            timestamp: Math.floor(Date.now() / 60000) * 60000
          }
        });
      }

      const realtimeMetric = this.realtimeMetrics.get(realtimeKey);
      const currentMinute = Math.floor(Date.now() / 60000) * 60000;
      
      if (realtimeMetric.current_minute.timestamp !== currentMinute) {
        // Move current minute to history
        realtimeMetric.last_5_minutes.push({
          ...realtimeMetric.current_minute,
          avg_response_time: realtimeMetric.current_minute.requests > 0 
            ? realtimeMetric.current_minute.total_response_time / realtimeMetric.current_minute.requests 
            : 0
        });
        
        // Keep only last 5 minutes
        if (realtimeMetric.last_5_minutes.length > 5) {
          realtimeMetric.last_5_minutes.shift();
        }
        
        // Reset current minute
        realtimeMetric.current_minute = {
          requests: 0,
          errors: 0,
          total_response_time: 0,
          timestamp: currentMinute
        };
      }

      realtimeMetric.current_minute.requests++;
      realtimeMetric.current_minute.total_response_time += data.response_time;
      
      if (data.status_code >= 400) {
        realtimeMetric.current_minute.errors++;
      }
    }

    async flushToDatabase() {
      try {
        // Flush hourly metrics
        for (const [key, metric] of this.hourlyMetrics.entries()) {
          const processedMetric = {
            ...metric,
            avg_response_time: metric.total_requests > 0 
              ? metric.total_response_time / metric.total_requests 
              : 0,
            unique_ips: metric.unique_ips.size,
            status_codes: Object.fromEntries(metric.status_codes)
          };

          await fastify.db.query(`
            INSERT INTO api_key_usage_stats (
              api_key_id, date, hour, endpoint, method, request_count,
              total_response_time, min_response_time, max_response_time,
              error_count, bytes_in, bytes_out
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (api_key_id, date, hour, endpoint, method, status_code)
            DO UPDATE SET
              request_count = api_key_usage_stats.request_count + $6,
              total_response_time = api_key_usage_stats.total_response_time + $7,
              min_response_time = LEAST(api_key_usage_stats.min_response_time, $8),
              max_response_time = GREATEST(api_key_usage_stats.max_response_time, $9),
              error_count = api_key_usage_stats.error_count + $10,
              bytes_in = api_key_usage_stats.bytes_in + $11,
              bytes_out = api_key_usage_stats.bytes_out + $12
          `, [
            processedMetric.api_key_id,
            processedMetric.date,
            processedMetric.hour,
            processedMetric.endpoint,
            processedMetric.method,
            processedMetric.total_requests,
            processedMetric.total_response_time,
            processedMetric.min_response_time === Infinity ? 0 : processedMetric.min_response_time,
            processedMetric.max_response_time,
            processedMetric.error_requests,
            processedMetric.total_bytes_in,
            processedMetric.total_bytes_out
          ]);
        }

        // Flush daily metrics to metrics_aggregates table
        for (const [key, metric] of this.dailyMetrics.entries()) {
          const processedMetric = {
            ...metric,
            avg_response_time: metric.total_requests > 0 
              ? metric.total_response_time / metric.total_requests 
              : 0,
            unique_ips: metric.unique_ips.size
          };

          await fastify.db.query(`
            INSERT INTO metrics_aggregates (
              tenant_id, api_key_id, date, total_requests, successful_requests,
              error_requests, avg_response_time, total_bytes_in, total_bytes_out, unique_ips
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (tenant_id, api_key_id, date, hour)
            DO UPDATE SET
              total_requests = metrics_aggregates.total_requests + $4,
              successful_requests = metrics_aggregates.successful_requests + $5,
              error_requests = metrics_aggregates.error_requests + $6,
              avg_response_time = (metrics_aggregates.avg_response_time + $7) / 2,
              total_bytes_in = metrics_aggregates.total_bytes_in + $8,
              total_bytes_out = metrics_aggregates.total_bytes_out + $9,
              unique_ips = GREATEST(metrics_aggregates.unique_ips, $10)
          `, [
            processedMetric.tenant_id,
            processedMetric.api_key_id,
            processedMetric.date,
            processedMetric.total_requests,
            processedMetric.successful_requests,
            processedMetric.error_requests,
            processedMetric.avg_response_time,
            processedMetric.total_bytes_in,
            processedMetric.total_bytes_out,
            processedMetric.unique_ips
          ]);
        }

        // Clear processed metrics
        this.hourlyMetrics.clear();
        this.dailyMetrics.clear();

        fastify.log.info(`Flushed ${this.hourlyMetrics.size + this.dailyMetrics.size} metrics to database`);
      } catch (error) {
        fastify.log.error('Failed to flush metrics to database:', error);
      }
    }

    getRealtimeMetrics(tenantId, apiKeyId) {
      const key = `${tenantId}:${apiKeyId}`;
      return this.realtimeMetrics.get(key) || null;
    }

    getAllRealtimeMetrics() {
      const metrics = {};
      for (const [key, value] of this.realtimeMetrics.entries()) {
        metrics[key] = {
          ...value,
          current_minute: {
            ...value.current_minute,
            avg_response_time: value.current_minute.requests > 0 
              ? value.current_minute.total_response_time / value.current_minute.requests 
              : 0
          }
        };
      }
      return metrics;
    }
  }

  // Dashboard metrics calculation engine
  class DashboardMetricsEngine {
    constructor(aggregator) {
      this.aggregator = aggregator;
    }

    async calculateDashboardMetrics(tenantId, timeRange = '24h') {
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
        case '30d':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      }

      try {
        // Get aggregated metrics from database
        const metricsQuery = `
          SELECT 
            SUM(total_requests) as total_requests,
            SUM(successful_requests) as successful_requests,
            SUM(error_requests) as error_requests,
            AVG(avg_response_time) as avg_response_time,
            SUM(total_bytes_in) as total_bytes_in,
            SUM(total_bytes_out) as total_bytes_out,
            MAX(unique_ips) as max_unique_ips
          FROM metrics_aggregates 
          WHERE tenant_id = $1 AND created_at >= $2
        `;
        
        const metricsResult = await fastify.db.query(metricsQuery, [tenantId, startDate]);
        const metrics = metricsResult.rows[0];

        // Get top endpoints
        const endpointsQuery = `
          SELECT 
            endpoint,
            method,
            SUM(request_count) as request_count,
            AVG(total_response_time / NULLIF(request_count, 0)) as avg_response_time,
            SUM(error_count) as error_count
          FROM api_key_usage_stats aus
          JOIN api_keys ak ON aus.api_key_id = ak.id
          WHERE ak.tenant_id = $1 AND aus.created_at >= $2
          GROUP BY endpoint, method
          ORDER BY request_count DESC
          LIMIT 10
        `;
        
        const endpointsResult = await fastify.db.query(endpointsQuery, [tenantId, startDate]);

        // Get hourly breakdown for charts
        const hourlyQuery = `
          SELECT 
            DATE_TRUNC('hour', created_at) as hour,
            SUM(total_requests) as requests,
            SUM(error_requests) as errors,
            AVG(avg_response_time) as avg_response_time
          FROM metrics_aggregates 
          WHERE tenant_id = $1 AND created_at >= $2
          GROUP BY DATE_TRUNC('hour', created_at)
          ORDER BY hour
        `;
        
        const hourlyResult = await fastify.db.query(hourlyQuery, [tenantId, startDate]);

        // Calculate error rate
        const errorRate = metrics.total_requests > 0 
          ? (metrics.error_requests / metrics.total_requests) * 100 
          : 0;

        // Get real-time metrics
        const realtimeMetrics = this.aggregator.getAllRealtimeMetrics();
        const tenantRealtimeMetrics = Object.entries(realtimeMetrics)
          .filter(([key]) => key.startsWith(`${tenantId}:`))
          .reduce((acc, [key, value]) => {
            acc[key] = value;
            return acc;
          }, {});

        return {
          summary: {
            total_requests: parseInt(metrics.total_requests) || 0,
            successful_requests: parseInt(metrics.successful_requests) || 0,
            error_requests: parseInt(metrics.error_requests) || 0,
            error_rate: parseFloat(errorRate.toFixed(2)),
            avg_response_time: parseFloat(metrics.avg_response_time) || 0,
            total_bytes_in: parseInt(metrics.total_bytes_in) || 0,
            total_bytes_out: parseInt(metrics.total_bytes_out) || 0,
            unique_ips: parseInt(metrics.max_unique_ips) || 0
          },
          top_endpoints: endpointsResult.rows,
          hourly_breakdown: hourlyResult.rows,
          realtime_metrics: tenantRealtimeMetrics,
          time_range: timeRange,
          generated_at: now.toISOString()
        };
      } catch (error) {
        fastify.log.error('Failed to calculate dashboard metrics:', error);
        throw error;
      }
    }

    async getApiKeyMetrics(tenantId, apiKeyId, timeRange = '24h') {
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
        case '30d':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      }

      try {
        const query = `
          SELECT 
            endpoint,
            method,
            SUM(request_count) as request_count,
            AVG(total_response_time / NULLIF(request_count, 0)) as avg_response_time,
            SUM(error_count) as error_count,
            MIN(min_response_time) as min_response_time,
            MAX(max_response_time) as max_response_time,
            SUM(bytes_in) as total_bytes_in,
            SUM(bytes_out) as total_bytes_out
          FROM api_key_usage_stats 
          WHERE api_key_id = $1 AND created_at >= $2
          GROUP BY endpoint, method
          ORDER BY request_count DESC
        `;
        
        const result = await fastify.db.query(query, [apiKeyId, startDate]);
        
        // Get real-time metrics for this API key
        const realtimeMetrics = this.aggregator.getRealtimeMetrics(tenantId, apiKeyId);

        return {
          api_key_id: apiKeyId,
          endpoints: result.rows,
          realtime_metrics: realtimeMetrics,
          time_range: timeRange,
          generated_at: now.toISOString()
        };
      } catch (error) {
        fastify.log.error('Failed to get API key metrics:', error);
        throw error;
      }
    }
  }

  // Initialize components
  const metricsAggregator = new MetricsAggregator();
  const dashboardEngine = new DashboardMetricsEngine(metricsAggregator);

  // Decorate fastify with analytics functionality
  fastify.decorate('analytics', {
    aggregator: metricsAggregator,
    dashboard: dashboardEngine,
    
    recordMetric(tenantId, apiKeyId, endpoint, method, data) {
      metricsAggregator.recordMetric(tenantId, apiKeyId, endpoint, method, data);
    },

    async getDashboardMetrics(tenantId, timeRange) {
      return dashboardEngine.calculateDashboardMetrics(tenantId, timeRange);
    },

    async getApiKeyMetrics(tenantId, apiKeyId, timeRange) {
      return dashboardEngine.getApiKeyMetrics(tenantId, apiKeyId, timeRange);
    },

    getRealtimeMetrics(tenantId, apiKeyId) {
      return metricsAggregator.getRealtimeMetrics(tenantId, apiKeyId);
    },

    getAllRealtimeMetrics() {
      return metricsAggregator.getAllRealtimeMetrics();
    }
  });

  // Set up periodic aggregation flush
  const flushInterval = setInterval(async () => {
    await metricsAggregator.flushToDatabase();
  }, config.aggregationInterval);

  // Cleanup on close
  fastify.addHook('onClose', async () => {
    clearInterval(flushInterval);
    await metricsAggregator.flushToDatabase();
  });

  fastify.log.info('Analytics plugin registered successfully');
}

module.exports = fp(analyticsPlugin);
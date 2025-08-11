// Database utility functions for enhanced API gateway

import { Pool, PoolClient } from 'pg';
import {
  Tenant,
  User,
  ApiKey,
  Route,
  Policy,
  Webhook,
  RequestLog,
  CreateTenantInput,
  CreateUserInput,
  CreateApiKeyInput,
  CreateRouteInput,
  CreatePolicyInput,
  CreateWebhookInput,
  LogRequestInput,
  ApiKeyUsageSummary,
  TenantAnalyticsSummary,
  DatabaseConfig
} from '../types/database';

export class DatabaseManager {
  private pool: Pool;

  constructor(config: DatabaseConfig) {
    this.pool = new Pool(config);
  }

  async getClient(): Promise<PoolClient> {
    return this.pool.connect();
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  // Tenant operations
  async createTenant(input: CreateTenantInput): Promise<Tenant> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO tenants (name, slug, plan, rate_limit_per_minute, settings, billing_email)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      const values = [
        input.name,
        input.slug,
        input.plan || 'free',
        input.rate_limit_per_minute || 100,
        JSON.stringify(input.settings || {}),
        input.billing_email
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getTenant(id: number): Promise<Tenant | null> {
    const client = await this.getClient();
    try {
      const result = await client.query('SELECT * FROM tenants WHERE id = $1', [id]);
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async getTenantBySlug(slug: string): Promise<Tenant | null> {
    const client = await this.getClient();
    try {
      const result = await client.query('SELECT * FROM tenants WHERE slug = $1', [slug]);
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async updateTenant(id: number, updates: Partial<Tenant>): Promise<Tenant | null> {
    const client = await this.getClient();
    try {
      const setClause = Object.keys(updates)
        .map((key, index) => `${key} = $${index + 2}`)
        .join(', ');
      
      const query = `
        UPDATE tenants 
        SET ${setClause}, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;
      
      const values = [id, ...Object.values(updates)];
      const result = await client.query(query, values);
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  // User operations
  async createUser(input: CreateUserInput): Promise<User> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO users (email, name, tenant_id, password_hash, role)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      const values = [
        input.email,
        input.name,
        input.tenant_id,
        input.password_hash,
        input.role || 'user'
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const client = await this.getClient();
    try {
      const result = await client.query('SELECT * FROM users WHERE email = $1', [email]);
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async getUsersByTenant(tenantId: number): Promise<User[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM users WHERE tenant_id = $1 ORDER BY created_at DESC',
        [tenantId]
      );
      return result.rows;
    } finally {
      client.release();
    }
  }

  // API Key operations
  async createApiKey(input: CreateApiKeyInput): Promise<ApiKey> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO api_keys (
          user_id, tenant_id, key_hash, name, permissions, rate_limit,
          ip_whitelist, environment, scopes, quota_limit, quota_period, expires_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;
      const values = [
        input.user_id,
        input.tenant_id,
        input.name, // This should be the hashed key
        input.name,
        JSON.stringify(input.permissions || []),
        input.rate_limit || 1000,
        JSON.stringify(input.ip_whitelist || []),
        input.environment || 'production',
        JSON.stringify(input.scopes || []),
        input.quota_limit,
        input.quota_period || 'monthly',
        input.expires_at
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getApiKeyByHash(keyHash: string): Promise<ApiKey | null> {
    const client = await this.getClient();
    try {
      const result = await client.query('SELECT * FROM api_keys WHERE key_hash = $1', [keyHash]);
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async getApiKeysByTenant(tenantId: number): Promise<ApiKey[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM api_keys WHERE tenant_id = $1 ORDER BY created_at DESC',
        [tenantId]
      );
      return result.rows;
    } finally {
      client.release();
    }
  }

  async updateApiKeyUsage(apiKeyId: number): Promise<void> {
    const client = await this.getClient();
    try {
      await client.query(
        'UPDATE api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = $1',
        [apiKeyId]
      );
    } finally {
      client.release();
    }
  }

  async revokeApiKey(id: number): Promise<boolean> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'UPDATE api_keys SET is_active = false WHERE id = $1',
        [id]
      );
      return result.rowCount > 0;
    } finally {
      client.release();
    }
  }

  // Route operations
  async createRoute(input: CreateRouteInput): Promise<Route> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO routes (
          tenant_id, path, method, target_url, auth_required, rate_limit,
          timeout, policies, openapi_spec, environment, version, created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;
      const values = [
        input.tenant_id,
        input.path,
        input.method.toUpperCase(),
        input.target_url,
        input.auth_required !== false,
        input.rate_limit,
        input.timeout || 30000,
        JSON.stringify(input.policies || []),
        input.openapi_spec ? JSON.stringify(input.openapi_spec) : null,
        input.environment || 'production',
        input.version || '1.0.0',
        input.created_by
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getRoutesByTenant(tenantId: number, environment?: string): Promise<Route[]> {
    const client = await this.getClient();
    try {
      let query = 'SELECT * FROM routes WHERE tenant_id = $1';
      const values: any[] = [tenantId];
      
      if (environment) {
        query += ' AND environment = $2';
        values.push(environment);
      }
      
      query += ' ORDER BY created_at DESC';
      
      const result = await client.query(query, values);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async findRoute(tenantId: number, path: string, method: string, environment: string = 'production'): Promise<Route | null> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM routes WHERE tenant_id = $1 AND path = $2 AND method = $3 AND environment = $4 AND is_active = true',
        [tenantId, path, method.toUpperCase(), environment]
      );
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  // Policy operations
  async createPolicy(input: CreatePolicyInput): Promise<Policy> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO policies (tenant_id, name, description, code, language, version, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;
      const values = [
        input.tenant_id,
        input.name,
        input.description,
        input.code,
        input.language || 'javascript',
        input.version || '1.0.0',
        input.created_by
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getPoliciesByTenant(tenantId: number): Promise<Policy[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM policies WHERE tenant_id = $1 AND is_active = true ORDER BY created_at DESC',
        [tenantId]
      );
      return result.rows;
    } finally {
      client.release();
    }
  }

  // Webhook operations
  async createWebhook(input: CreateWebhookInput): Promise<Webhook> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO webhooks (tenant_id, url, events, secret)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      const values = [
        input.tenant_id,
        input.url,
        input.events,
        input.secret
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getWebhooksByTenant(tenantId: number): Promise<Webhook[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM webhooks WHERE tenant_id = $1 AND is_active = true ORDER BY created_at DESC',
        [tenantId]
      );
      return result.rows;
    } finally {
      client.release();
    }
  }

  // Request logging
  async logRequest(input: LogRequestInput): Promise<RequestLog> {
    const client = await this.getClient();
    try {
      const query = `
        INSERT INTO request_logs (
          api_key_id, tenant_id, request_id, endpoint, method, status_code,
          response_time, ip_address, user_agent, request_size, response_size,
          error_message, upstream_url, cache_hit
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *
      `;
      const values = [
        input.api_key_id,
        input.tenant_id,
        input.request_id,
        input.endpoint,
        input.method.toUpperCase(),
        input.status_code,
        input.response_time,
        input.ip_address,
        input.user_agent,
        input.request_size,
        input.response_size,
        input.error_message,
        input.upstream_url,
        input.cache_hit || false
      ];
      
      const result = await client.query(query, values);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  // Rate limiting and quota methods
  async getTenantConfig(tenantId: number): Promise<Tenant | null> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        `SELECT 
          id, name, slug, plan, rate_limit_per_minute,
          daily_quota, monthly_quota, quota_reset_day,
          settings, created_at, updated_at
        FROM tenants 
        WHERE id = $1`,
        [tenantId]
      );
      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async getRateLimitPolicies(tenantId: number, scope?: string): Promise<any[]> {
    const client = await this.getClient();
    try {
      let query = `
        SELECT * FROM rate_limit_policies 
        WHERE tenant_id = $1 AND is_active = true
      `;
      const params = [tenantId];

      if (scope) {
        query += ` AND scope = $2`;
        params.push(scope);
      }

      query += ` ORDER BY created_at DESC`;

      const result = await client.query(query, params);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async getQuotaPolicies(tenantId: number, scope?: string): Promise<any[]> {
    const client = await this.getClient();
    try {
      let query = `
        SELECT * FROM quota_policies 
        WHERE tenant_id = $1 AND is_active = true
      `;
      const params = [tenantId];

      if (scope) {
        query += ` AND scope = $2`;
        params.push(scope);
      }

      query += ` ORDER BY period_type, created_at DESC`;

      const result = await client.query(query, params);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async getQuotaUsage(tenantId: number, apiKeyId?: number, userId?: number): Promise<any[]> {
    const client = await this.getClient();
    try {
      let query = `
        SELECT 
          qu.*,
          qp.name as policy_name,
          qp.quota_type,
          qp.period_type,
          qp.soft_limit_percentage
        FROM quota_usage qu
        JOIN quota_policies qp ON qu.quota_policy_id = qp.id
        WHERE qu.tenant_id = $1 
          AND qu.period_end > NOW()
          AND qp.is_active = true
      `;
      const params = [tenantId];

      if (apiKeyId) {
        query += ` AND qu.api_key_id = $${params.length + 1}`;
        params.push(apiKeyId);
      }

      if (userId) {
        query += ` AND qu.user_id = $${params.length + 1}`;
        params.push(userId);
      }

      const result = await client.query(query, params);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async recordRateLimitEvent(eventData: any): Promise<any> {
    const client = await this.getClient();
    try {
      const {
        tenant_id,
        api_key_id,
        user_id,
        event_type,
        endpoint,
        method,
        ip_address,
        user_agent,
        policy_name,
        limit_value,
        current_usage,
        exceeded_by,
        window_size,
        metadata = {}
      } = eventData;

      const result = await client.query(`
        INSERT INTO rate_limit_events (
          tenant_id, api_key_id, user_id, event_type, endpoint, method,
          ip_address, user_agent, policy_name, limit_value, current_usage,
          exceeded_by, window_size, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING id
      `, [
        tenant_id, api_key_id, user_id, event_type, endpoint, method,
        ip_address, user_agent, policy_name, limit_value, current_usage,
        exceeded_by, window_size, JSON.stringify(metadata)
      ]);

      return result.rows[0];
    } finally {
      client.release();
    }
  }

  async getEndpointRateLimit(endpoint: string, method: string, tenantId: number): Promise<any | null> {
    const client = await this.getClient();
    try {
      const result = await client.query(`
        SELECT rate_limit, window_size, policy_type
        FROM endpoint_rate_limits 
        WHERE tenant_id = $1 
          AND endpoint_pattern = $2 
          AND method = $3 
          AND is_active = true
      `, [tenantId, endpoint, method]);

      return result.rows[0] || null;
    } finally {
      client.release();
    }
  }

  async getApiKeyRateOverrides(apiKeyId: number): Promise<any[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(`
        SELECT *
        FROM api_key_rate_overrides 
        WHERE api_key_id = $1 
          AND is_active = true
          AND (valid_from IS NULL OR valid_from <= NOW())
          AND (valid_until IS NULL OR valid_until > NOW())
      `, [apiKeyId]);

      return result.rows;
    } finally {
      client.release();
    }
  }

  async updateRateLimitAnalytics(analyticsData: any): Promise<void> {
    const client = await this.getClient();
    try {
      const {
        tenant_id,
        api_key_id,
        date,
        hour,
        endpoint,
        method,
        total_requests = 1,
        rate_limited_requests = 0,
        quota_exceeded_requests = 0,
        response_time,
        unique_ips = 1
      } = analyticsData;

      await client.query(`
        INSERT INTO rate_limit_analytics (
          tenant_id, api_key_id, date, hour, endpoint, method,
          total_requests, rate_limited_requests, quota_exceeded_requests,
          avg_response_time, unique_ips
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (tenant_id, api_key_id, date, hour, endpoint, method)
        DO UPDATE SET
          total_requests = rate_limit_analytics.total_requests + $7,
          rate_limited_requests = rate_limit_analytics.rate_limited_requests + $8,
          quota_exceeded_requests = rate_limit_analytics.quota_exceeded_requests + $9,
          avg_response_time = CASE 
            WHEN $10 IS NOT NULL THEN 
              (COALESCE(rate_limit_analytics.avg_response_time, 0) + $10) / 2
            ELSE rate_limit_analytics.avg_response_time
          END,
          unique_ips = GREATEST(rate_limit_analytics.unique_ips, $11),
          updated_at = NOW()
      `, [
        tenant_id, api_key_id, date, hour, endpoint, method,
        total_requests, rate_limited_requests, quota_exceeded_requests,
        response_time, unique_ips
      ]);
    } finally {
      client.release();
    }
  }

  async getRateLimitAnalytics(tenantId: number, options: any = {}): Promise<any[]> {
    const client = await this.getClient();
    try {
      const {
        startDate,
        endDate,
        apiKeyId,
        endpoint,
        method,
        groupBy = 'date'
      } = options;

      let query = `
        SELECT 
          tenant_id,
          ${groupBy === 'hour' ? 'date, hour,' : ''}
          ${apiKeyId ? 'api_key_id,' : ''}
          ${endpoint ? 'endpoint, method,' : ''}
          SUM(total_requests) as total_requests,
          SUM(rate_limited_requests) as rate_limited_requests,
          SUM(quota_exceeded_requests) as quota_exceeded_requests,
          AVG(avg_response_time) as avg_response_time,
          MAX(unique_ips) as max_unique_ips
        FROM rate_limit_analytics
        WHERE tenant_id = $1
      `;
      const params = [tenantId];

      if (startDate) {
        query += ` AND date >= $${params.length + 1}`;
        params.push(startDate);
      }

      if (endDate) {
        query += ` AND date <= $${params.length + 1}`;
        params.push(endDate);
      }

      if (apiKeyId) {
        query += ` AND api_key_id = $${params.length + 1}`;
        params.push(apiKeyId);
      }

      if (endpoint) {
        query += ` AND endpoint = $${params.length + 1}`;
        params.push(endpoint);
      }

      if (method) {
        query += ` AND method = $${params.length + 1}`;
        params.push(method);
      }

      query += ` GROUP BY tenant_id`;
      if (groupBy === 'hour') query += `, date, hour`;
      if (apiKeyId) query += `, api_key_id`;
      if (endpoint) query += `, endpoint, method`;
      query += ` ORDER BY ${groupBy === 'hour' ? 'date, hour' : 'total_requests'} DESC`;

      const result = await client.query(query, params);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async incrementQuotaUsage(tenantId: number, apiKeyId?: number, userId?: number, increment: number = 1): Promise<void> {
    const client = await this.getClient();
    try {
      await client.query(`
        SELECT increment_quota_usage($1, $2, $3, $4)
      `, [tenantId, apiKeyId, userId, increment]);
    } finally {
      client.release();
    }
  }

  // Analytics and reporting
  async getApiKeyUsageSummary(tenantId: number, days: number = 30): Promise<ApiKeyUsageSummary[]> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'SELECT * FROM api_key_usage_summary WHERE tenant_id = $1',
        [tenantId]
      );
      return result.rows;
    } finally {
      client.release();
    }
  }

  async getTenantAnalyticsSummary(): Promise<TenantAnalyticsSummary[]> {
    const client = await this.getClient();
    try {
      const result = await client.query('SELECT * FROM tenant_analytics_summary');
      return result.rows;
    } finally {
      client.release();
    }
  }

  async getRequestStats(tenantId: number, days: number = 7): Promise<any[]> {
    const client = await this.getClient();
    try {
      const query = `
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as total_requests,
          COUNT(*) FILTER (WHERE status_code >= 200 AND status_code < 300) as successful_requests,
          COUNT(*) FILTER (WHERE status_code >= 400) as error_requests,
          AVG(response_time) as avg_response_time,
          SUM(request_size) as total_bytes_in,
          SUM(response_size) as total_bytes_out
        FROM request_logs 
        WHERE tenant_id = $1 AND created_at >= CURRENT_DATE - INTERVAL '${days} days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `;
      
      const result = await client.query(query, [tenantId]);
      return result.rows;
    } finally {
      client.release();
    }
  }

  async getTopEndpoints(tenantId: number, limit: number = 10): Promise<any[]> {
    const client = await this.getClient();
    try {
      const query = `
        SELECT 
          endpoint,
          method,
          COUNT(*) as request_count,
          AVG(response_time) as avg_response_time,
          COUNT(*) FILTER (WHERE status_code >= 400) as error_count
        FROM request_logs 
        WHERE tenant_id = $1 AND created_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY endpoint, method
        ORDER BY request_count DESC
        LIMIT $2
      `;
      
      const result = await client.query(query, [tenantId, limit]);
      return result.rows;
    } finally {
      client.release();
    }
  }

  // Health check
  async healthCheck(): Promise<boolean> {
    const client = await this.getClient();
    try {
      await client.query('SELECT 1');
      return true;
    } catch (error) {
      return false;
    } finally {
      client.release();
    }
  }

  // Transaction support
  async withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.getClient();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // Batch operations
  async batchInsertRequestLogs(logs: LogRequestInput[]): Promise<void> {
    if (logs.length === 0) return;

    const client = await this.getClient();
    try {
      const values: any[] = [];
      const placeholders: string[] = [];
      
      logs.forEach((log, index) => {
        const baseIndex = index * 14;
        placeholders.push(`($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, $${baseIndex + 6}, $${baseIndex + 7}, $${baseIndex + 8}, $${baseIndex + 9}, $${baseIndex + 10}, $${baseIndex + 11}, $${baseIndex + 12}, $${baseIndex + 13}, $${baseIndex + 14})`);
        
        values.push(
          log.api_key_id,
          log.tenant_id,
          log.request_id,
          log.endpoint,
          log.method.toUpperCase(),
          log.status_code,
          log.response_time,
          log.ip_address,
          log.user_agent,
          log.request_size,
          log.response_size,
          log.error_message,
          log.upstream_url,
          log.cache_hit || false
        );
      });

      const query = `
        INSERT INTO request_logs (
          api_key_id, tenant_id, request_id, endpoint, method, status_code,
          response_time, ip_address, user_agent, request_size, response_size,
          error_message, upstream_url, cache_hit
        )
        VALUES ${placeholders.join(', ')}
      `;

      await client.query(query, values);
    } finally {
      client.release();
    }
  }

  // Cleanup operations
  async cleanupOldLogs(retentionDays: number = 90): Promise<number> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'DELETE FROM request_logs WHERE created_at < CURRENT_DATE - INTERVAL $1',
        [`${retentionDays} days`]
      );
      return result.rowCount || 0;
    } finally {
      client.release();
    }
  }

  async cleanupExpiredApiKeys(): Promise<number> {
    const client = await this.getClient();
    try {
      const result = await client.query(
        'UPDATE api_keys SET is_active = false WHERE expires_at < CURRENT_TIMESTAMP AND is_active = true'
      );
      return result.rowCount || 0;
    } finally {
      client.release();
    }
  }
}

// Singleton instance
let dbManager: DatabaseManager | null = null;

export function initializeDatabase(config: DatabaseConfig): DatabaseManager {
  if (!dbManager) {
    dbManager = new DatabaseManager(config);
  }
  return dbManager;
}

export function getDatabase(): DatabaseManager {
  if (!dbManager) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return dbManager;
}

export async function closeDatabase(): Promise<void> {
  if (dbManager) {
    await dbManager.close();
    dbManager = null;
  }
}
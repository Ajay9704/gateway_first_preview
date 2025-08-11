const fp = require('fastify-plugin');
const { Pool } = require('pg');
const crypto = require('crypto');

async function databasePlugin(fastify, options) {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Test connection
  try {
    await pool.query('SELECT NOW()');
    fastify.log.info('Database connected successfully');
  } catch (err) {
    fastify.log.error('Database connection failed:', err);
    throw err;
  }

  // Add to fastify instance
  fastify.decorate('db', {
    pool,
    
    // Tenant management
    async createTenant(tenantData) {
      const { name, slug, plan = 'free', rate_limit_per_minute = 100, settings = {}, billing_email } = tenantData;
      const query = `
        INSERT INTO tenants (name, slug, plan, rate_limit_per_minute, settings, billing_email, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [name, slug, plan, rate_limit_per_minute, JSON.stringify(settings), billing_email]);
      return result.rows[0];
    },

    async getTenantById(id) {
      const query = 'SELECT * FROM tenants WHERE id = $1';
      const result = await pool.query(query, [id]);
      return result.rows[0];
    },

    async getTenantBySlug(slug) {
      const query = 'SELECT * FROM tenants WHERE slug = $1';
      const result = await pool.query(query, [slug]);
      return result.rows[0];
    },

    async updateTenant(id, updates) {
      const fields = [];
      const values = [];
      let paramCount = 1;

      Object.entries(updates).forEach(([key, value]) => {
        if (key === 'settings') {
          fields.push(`${key} = $${paramCount}`);
          values.push(JSON.stringify(value));
        } else {
          fields.push(`${key} = $${paramCount}`);
          values.push(value);
        }
        paramCount++;
      });

      fields.push(`updated_at = NOW()`);
      values.push(id);

      const query = `UPDATE tenants SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;
      const result = await pool.query(query, values);
      return result.rows[0];
    },

    // User management
    async createUser(userData) {
      const { email, name, tenant_id, password_hash, role = 'user' } = userData;
      const query = `
        INSERT INTO users (email, name, tenant_id, password_hash, role, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [email, name, tenant_id, password_hash, role]);
      return result.rows[0];
    },

    async getUserById(id) {
      const query = 'SELECT * FROM users WHERE id = $1';
      const result = await pool.query(query, [id]);
      return result.rows[0];
    },

    async getUserByEmail(email) {
      const query = 'SELECT * FROM users WHERE email = $1';
      const result = await pool.query(query, [email]);
      return result.rows[0];
    },

    async updateUser(id, updates) {
      const fields = [];
      const values = [];
      let paramCount = 1;

      Object.entries(updates).forEach(([key, value]) => {
        fields.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      });

      fields.push(`updated_at = NOW()`);
      values.push(id);

      const query = `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;
      const result = await pool.query(query, values);
      return result.rows[0];
    },

    // API Key management
    async createApiKey(keyData) {
      const { 
        user_id, 
        tenant_id,
        key_hash, 
        name, 
        permissions = [], 
        rate_limit = 1000,
        ip_whitelist = [],
        environment = 'production',
        scopes = [],
        quota_limit,
        quota_period = 'monthly',
        expires_at
      } = keyData;
      
      const query = `
        INSERT INTO api_keys (
          user_id, tenant_id, key_hash, name, permissions, rate_limit, 
          ip_whitelist, environment, scopes, quota_limit, quota_period, expires_at, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
        RETURNING *
      `;
      
      const result = await pool.query(query, [
        user_id, tenant_id, key_hash, name, JSON.stringify(permissions), rate_limit,
        JSON.stringify(ip_whitelist), environment, JSON.stringify(scopes), quota_limit, quota_period, expires_at
      ]);
      return result.rows[0];
    },

    async getApiKeyByHash(keyHash) {
      const query = `
        SELECT ak.*, u.tenant_id, u.email, u.name as user_name, t.name as tenant_name, t.slug as tenant_slug
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
        JOIN tenants t ON ak.tenant_id = t.id
        WHERE ak.key_hash = $1 AND ak.is_active = true
      `;
      const result = await pool.query(query, [keyHash]);
      return result.rows[0];
    },

    async getApiKeysByTenant(tenantId, environment = null) {
      let query = `
        SELECT ak.*, u.name as user_name, u.email as user_email
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
        WHERE ak.tenant_id = $1
      `;
      const params = [tenantId];

      if (environment) {
        query += ` AND ak.environment = $2`;
        params.push(environment);
      }

      query += ` ORDER BY ak.created_at DESC`;
      const result = await pool.query(query, params);
      return result.rows;
    },

    async updateApiKey(id, updates) {
      const fields = [];
      const values = [];
      let paramCount = 1;

      Object.entries(updates).forEach(([key, value]) => {
        if (['permissions', 'ip_whitelist', 'scopes'].includes(key)) {
          fields.push(`${key} = $${paramCount}`);
          values.push(JSON.stringify(value));
        } else {
          fields.push(`${key} = $${paramCount}`);
          values.push(value);
        }
        paramCount++;
      });

      values.push(id);
      const query = `UPDATE api_keys SET ${fields.join(', ')} WHERE id = $${paramCount} RETURNING *`;
      const result = await pool.query(query, values);
      return result.rows[0];
    },

    async revokeApiKey(id) {
      const query = 'UPDATE api_keys SET is_active = false WHERE id = $1 RETURNING *';
      const result = await pool.query(query, [id]);
      return result.rows[0];
    },

    // Route management
    async createRoute(routeData) {
      const {
        tenant_id,
        path,
        method,
        target_url,
        auth_required = true,
        rate_limit,
        timeout = 30000,
        policies = [],
        openapi_spec,
        environment = 'production',
        version = '1.0.0',
        created_by
      } = routeData;

      const query = `
        INSERT INTO routes (
          tenant_id, path, method, target_url, auth_required, rate_limit,
          timeout, policies, openapi_spec, environment, version, created_by, created_at, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
        RETURNING *
      `;

      const result = await pool.query(query, [
        tenant_id, path, method.toUpperCase(), target_url, auth_required, rate_limit,
        timeout, JSON.stringify(policies), openapi_spec ? JSON.stringify(openapi_spec) : null,
        environment, version, created_by
      ]);
      return result.rows[0];
    },

    async getRoutesByTenant(tenantId, environment = null) {
      let query = 'SELECT * FROM routes WHERE tenant_id = $1 AND is_active = true';
      const params = [tenantId];

      if (environment) {
        query += ' AND environment = $2';
        params.push(environment);
      }

      query += ' ORDER BY path, method';
      const result = await pool.query(query, params);
      return result.rows;
    },

    async getRouteByPathAndMethod(tenantId, path, method, environment = 'production') {
      const query = `
        SELECT * FROM routes 
        WHERE tenant_id = $1 AND path = $2 AND method = $3 AND environment = $4 AND is_active = true
      `;
      const result = await pool.query(query, [tenantId, path, method.toUpperCase(), environment]);
      return result.rows[0];
    },

    // Environment management
    async createEnvironment(envData) {
      const { tenant_id, name, slug, description, base_url, settings = {} } = envData;
      const query = `
        INSERT INTO environments (tenant_id, name, slug, description, base_url, settings, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [tenant_id, name, slug, description, base_url, JSON.stringify(settings)]);
      return result.rows[0];
    },

    async getEnvironmentsByTenant(tenantId) {
      const query = 'SELECT * FROM environments WHERE tenant_id = $1 AND is_active = true ORDER BY name';
      const result = await pool.query(query, [tenantId]);
      return result.rows;
    },

    // Usage logging
    async logRequest(logData) {
      const { 
        api_key_id, 
        tenant_id,
        request_id,
        endpoint, 
        method, 
        status_code, 
        response_time, 
        ip_address,
        user_agent,
        request_size,
        response_size,
        error_message,
        upstream_url,
        cache_hit = false
      } = logData;
      
      const query = `
        INSERT INTO request_logs (
          api_key_id, tenant_id, request_id, endpoint, method, status_code, 
          response_time, ip_address, user_agent, request_size, response_size,
          error_message, upstream_url, cache_hit, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
      `;
      
      await pool.query(query, [
        api_key_id, tenant_id, request_id, endpoint, method.toUpperCase(), status_code,
        response_time, ip_address, user_agent, request_size, response_size,
        error_message, upstream_url, cache_hit
      ]);
    },

    // Rate limiting
    async getRateLimitData(keyId, window) {
      const query = `
        SELECT COUNT(*) as request_count
        FROM request_logs
        WHERE api_key_id = $1 AND created_at > NOW() - INTERVAL '${window} seconds'
      `;
      const result = await pool.query(query, [keyId]);
      return parseInt(result.rows[0].request_count);
    },

    // Usage analytics
    async getUsageStats(tenantId, startDate, endDate) {
      const query = `
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as requests,
          AVG(response_time) as avg_response_time,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as errors
        FROM request_logs
        WHERE tenant_id = $1 AND created_at BETWEEN $2 AND $3
        GROUP BY DATE(created_at)
        ORDER BY date
      `;
      const result = await pool.query(query, [tenantId, startDate, endDate]);
      return result.rows;
    },

    async getTenantStats(tenantId) {
      const query = `
        SELECT 
          COUNT(DISTINCT rl.id) as total_requests,
          COUNT(DISTINCT ak.id) as total_api_keys,
          COUNT(DISTINCT u.id) as active_users,
          ROUND(
            COUNT(CASE WHEN rl.status_code >= 400 THEN 1 END)::decimal / 
            NULLIF(COUNT(rl.id), 0) * 100, 2
          ) as error_rate,
          ROUND(AVG(rl.response_time), 2) as avg_response_time
        FROM tenants t
        LEFT JOIN request_logs rl ON t.id = rl.tenant_id AND rl.created_at > NOW() - INTERVAL '30 days'
        LEFT JOIN api_keys ak ON t.id = ak.tenant_id AND ak.is_active = true
        LEFT JOIN users u ON t.id = u.tenant_id AND u.is_active = true
        WHERE t.id = $1
        GROUP BY t.id
      `;
      const result = await pool.query(query, [tenantId]);
      return result.rows[0];
    },

    // Webhook management
    async createWebhook(webhookData) {
      const { tenant_id, url, events, secret } = webhookData;
      const query = `
        INSERT INTO webhooks (tenant_id, url, events, secret, created_at)
        VALUES ($1, $2, $3, $4, NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [tenant_id, url, events, secret]);
      return result.rows[0];
    },

    async getWebhooksByTenant(tenantId) {
      const query = 'SELECT * FROM webhooks WHERE tenant_id = $1 AND is_active = true ORDER BY created_at DESC';
      const result = await pool.query(query, [tenantId]);
      return result.rows;
    },

    async logWebhookDelivery(deliveryData) {
      const { webhook_id, event_type, payload, response_status, response_body, attempt_count } = deliveryData;
      const query = `
        INSERT INTO webhook_deliveries (
          webhook_id, event_type, payload, response_status, response_body, attempt_count, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [
        webhook_id, event_type, JSON.stringify(payload), response_status, response_body, attempt_count
      ]);
      return result.rows[0];
    },

    // Audit logging
    async logAudit(auditData) {
      const { tenant_id, user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent } = auditData;
      const query = `
        INSERT INTO audit_logs (
          tenant_id, user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [
        tenant_id, user_id, action, resource_type, resource_id,
        old_values ? JSON.stringify(old_values) : null,
        new_values ? JSON.stringify(new_values) : null,
        ip_address, user_agent
      ]);
      return result.rows[0];
    },

    // Session management
    async createSession(sessionData) {
      const { user_id, session_token, refresh_token, expires_at, ip_address, user_agent } = sessionData;
      const query = `
        INSERT INTO sessions (user_id, session_token, refresh_token, expires_at, ip_address, user_agent, created_at, last_accessed_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
        RETURNING *
      `;
      const result = await pool.query(query, [user_id, session_token, refresh_token, expires_at, ip_address, user_agent]);
      return result.rows[0];
    },

    async getSessionByToken(sessionToken) {
      const query = `
        SELECT s.*, u.email, u.name, u.tenant_id, u.role
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.session_token = $1 AND s.is_active = true AND s.expires_at > NOW()
      `;
      const result = await pool.query(query, [sessionToken]);
      return result.rows[0];
    },

    async updateSessionAccess(sessionToken) {
      const query = 'UPDATE sessions SET last_accessed_at = NOW() WHERE session_token = $1';
      await pool.query(query, [sessionToken]);
    },

    async revokeSession(sessionToken) {
      const query = 'UPDATE sessions SET is_active = false WHERE session_token = $1';
      await pool.query(query, [sessionToken]);
    },

    // Metrics aggregation
    async createMetricsAggregate(metricsData) {
      const {
        tenant_id, api_key_id, date, hour, total_requests, successful_requests,
        error_requests, avg_response_time, total_bytes_in, total_bytes_out, unique_ips
      } = metricsData;

      const query = `
        INSERT INTO metrics_aggregates (
          tenant_id, api_key_id, date, hour, total_requests, successful_requests,
          error_requests, avg_response_time, total_bytes_in, total_bytes_out, unique_ips, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
        ON CONFLICT (tenant_id, api_key_id, date, hour)
        DO UPDATE SET
          total_requests = EXCLUDED.total_requests,
          successful_requests = EXCLUDED.successful_requests,
          error_requests = EXCLUDED.error_requests,
          avg_response_time = EXCLUDED.avg_response_time,
          total_bytes_in = EXCLUDED.total_bytes_in,
          total_bytes_out = EXCLUDED.total_bytes_out,
          unique_ips = EXCLUDED.unique_ips
        RETURNING *
      `;

      const result = await pool.query(query, [
        tenant_id, api_key_id, date, hour, total_requests, successful_requests,
        error_requests, avg_response_time, total_bytes_in, total_bytes_out, unique_ips
      ]);
      return result.rows[0];
    },

    // Authentication methods
    async getDeveloperByEmail(email) {
      const query = `
        SELECT dp.*, t.name as tenant_name, t.slug as tenant_slug
        FROM developer_portal_users dp
        LEFT JOIN tenants t ON dp.tenant_id = t.id
        WHERE dp.email = $1 AND dp.is_active = true
      `;
      const result = await pool.query(query, [email]);
      return result.rows[0];
    },

    async getUserWithRoles(userId) {
      const query = `
        SELECT u.*, 
               COALESCE(jsonb_agg(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL), '[]') as assigned_roles,
               COALESCE(jsonb_agg(DISTINCT perm.value) FILTER (WHERE perm.value IS NOT NULL), '[]') as effective_permissions
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
        LEFT JOIN roles r ON ur.role_id = r.id
        LEFT JOIN LATERAL jsonb_array_elements_text(
          COALESCE(u.permissions, '[]'::jsonb) || COALESCE(r.permissions, '[]'::jsonb)
        ) AS perm(value) ON true
        WHERE u.id = $1 AND u.is_active = true
        GROUP BY u.id
      `;
      const result = await pool.query(query, [userId]);
      return result.rows[0];
    },

    async createRefreshToken(userId, tokenHash, expiresAt, userAgent, ipAddress) {
      const query = `
        INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip_address)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `;
      const result = await pool.query(query, [userId, tokenHash, expiresAt, userAgent, ipAddress]);
      return result.rows[0];
    },

    async getRefreshToken(tokenHash) {
      const query = `
        SELECT rt.*, u.email, u.name, u.tenant_id, u.roles, u.permissions
        FROM refresh_tokens rt
        JOIN users u ON rt.user_id = u.id
        WHERE rt.token_hash = $1 AND rt.expires_at > NOW() AND rt.is_revoked = false
      `;
      const result = await pool.query(query, [tokenHash]);
      return result.rows[0];
    },

    async revokeRefreshToken(tokenHash) {
      const query = `
        UPDATE refresh_tokens 
        SET is_revoked = true, updated_at = NOW()
        WHERE token_hash = $1
      `;
      await pool.query(query, [tokenHash]);
    },

    async logAuthentication(authData) {
      const { userId, email, authMethod, success, failureReason, ipAddress, userAgent, apiKeyId } = authData;
      const query = `
        INSERT INTO authentication_logs 
        (user_id, email, auth_method, success, failure_reason, ip_address, user_agent, api_key_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;
      const result = await pool.query(query, [
        userId, email, authMethod, success, failureReason, ipAddress, userAgent, apiKeyId
      ]);
      return result.rows[0];
    },

    async assignRoleToUser(userId, roleId, grantedBy) {
      const query = `
        INSERT INTO user_roles (user_id, role_id, granted_by)
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, role_id) DO NOTHING
        RETURNING *
      `;
      const result = await pool.query(query, [userId, roleId, grantedBy]);
      return result.rows[0];
    },

    async removeRoleFromUser(userId, roleId) {
      const query = `
        DELETE FROM user_roles 
        WHERE user_id = $1 AND role_id = $2
      `;
      await pool.query(query, [userId, roleId]);
    },

    async getRoleByName(roleName) {
      const query = 'SELECT * FROM roles WHERE name = $1';
      const result = await pool.query(query, [roleName]);
      return result.rows[0];
    },

    async createRole(roleData) {
      const { name, description, permissions, isSystemRole = false } = roleData;
      const query = `
        INSERT INTO roles (name, description, permissions, is_system_role)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      const result = await pool.query(query, [name, description, JSON.stringify(permissions), isSystemRole]);
      return result.rows[0];
    },

    async updateApiKeyWithRoles(keyId, roles, permissions) {
      const query = `
        UPDATE api_keys 
        SET roles = $2, permissions = $3, updated_at = NOW()
        WHERE id = $1
        RETURNING *
      `;
      const result = await pool.query(query, [keyId, JSON.stringify(roles), JSON.stringify(permissions)]);
      return result.rows[0];
    },

    // Utility functions
    async runMigration(migrationSql) {
      return await pool.query(migrationSql);
    },

    async healthCheck() {
      const result = await pool.query('SELECT NOW() as timestamp, version() as version');
      return result.rows[0];
    }
  });

  // Graceful shutdown
  fastify.addHook('onClose', async (instance, done) => {
    await pool.end();
    done();
  });
}

module.exports = fp(databasePlugin);
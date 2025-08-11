const { pool } = require('../plugins/database');

class EnvironmentService {
  /**
   * Get all environments
   */
  async getAllEnvironments() {
    const query = `
      SELECT id, name, slug, description, is_active, config, created_at, updated_at
      FROM environments
      ORDER BY 
        CASE slug 
          WHEN 'development' THEN 1 
          WHEN 'staging' THEN 2 
          WHEN 'production' THEN 3 
          ELSE 4 
        END
    `;
    
    const result = await pool.query(query);
    return result.rows;
  }

  /**
   * Get environment by slug
   */
  async getEnvironmentBySlug(slug) {
    const query = `
      SELECT id, name, slug, description, is_active, config, created_at, updated_at
      FROM environments
      WHERE slug = $1
    `;
    
    const result = await pool.query(query, [slug]);
    return result.rows[0];
  }

  /**
   * Create new environment
   */
  async createEnvironment(environmentData) {
    const { name, slug, description, config = {} } = environmentData;
    
    const query = `
      INSERT INTO environments (name, slug, description, config)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, slug, description, is_active, config, created_at, updated_at
    `;
    
    const result = await pool.query(query, [name, slug, description, JSON.stringify(config)]);
    return result.rows[0];
  }

  /**
   * Update environment
   */
  async updateEnvironment(id, environmentData) {
    const { name, description, is_active, config } = environmentData;
    
    const query = `
      UPDATE environments 
      SET name = $2, description = $3, is_active = $4, config = $5, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, name, slug, description, is_active, config, created_at, updated_at
    `;
    
    const result = await pool.query(query, [id, name, description, is_active, JSON.stringify(config)]);
    return result.rows[0];
  }

  /**
   * Get environment-specific routes
   */
  async getEnvironmentRoutes(environmentId, tenantId = null) {
    let query = `
      SELECT r.*, t.name as tenant_name
      FROM routes r
      LEFT JOIN tenants t ON r.tenant_id = t.id
      WHERE r.environment_id = $1 AND r.is_active = true
    `;
    const params = [environmentId];
    
    if (tenantId) {
      query += ` AND r.tenant_id = $2`;
      params.push(tenantId);
    }
    
    query += ` ORDER BY r.path, r.method`;
    
    const result = await pool.query(query, params);
    return result.rows;
  }

  /**
   * Create or update route for environment
   */
  async upsertRoute(routeData) {
    const { 
      environment_id, 
      tenant_id, 
      path, 
      method, 
      target_url, 
      auth_required = true, 
      rate_limit, 
      timeout = 30000, 
      policies = [] 
    } = routeData;

    const query = `
      INSERT INTO routes (environment_id, tenant_id, path, method, target_url, auth_required, rate_limit, timeout, policies)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (environment_id, path, method) 
      DO UPDATE SET 
        target_url = EXCLUDED.target_url,
        auth_required = EXCLUDED.auth_required,
        rate_limit = EXCLUDED.rate_limit,
        timeout = EXCLUDED.timeout,
        policies = EXCLUDED.policies,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    
    const result = await pool.query(query, [
      environment_id, tenant_id, path, method, target_url, 
      auth_required, rate_limit, timeout, JSON.stringify(policies)
    ]);
    
    return result.rows[0];
  }

  /**
   * Promote configuration from source to target environment
   */
  async promoteEnvironment(sourceEnvId, targetEnvId, userId, options = {}) {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      // Get source environment configuration
      const sourceConfig = await this.getEnvironmentConfig(sourceEnvId);
      const sourceRoutes = await this.getEnvironmentRoutes(sourceEnvId);
      
      // Create deployment record
      const deploymentQuery = `
        INSERT INTO environment_deployments 
        (source_environment_id, target_environment_id, deployment_type, config_snapshot, routes_snapshot, deployed_by, status)
        VALUES ($1, $2, $3, $4, $5, $6, 'in_progress')
        RETURNING id
      `;
      
      const deploymentResult = await client.query(deploymentQuery, [
        sourceEnvId, 
        targetEnvId, 
        'promotion',
        JSON.stringify(sourceConfig),
        JSON.stringify(sourceRoutes),
        userId
      ]);
      
      const deploymentId = deploymentResult.rows[0].id;
      
      // Copy routes if specified
      if (options.includeRoutes !== false) {
        // Clear existing routes in target environment (optional)
        if (options.replaceRoutes) {
          await client.query('DELETE FROM routes WHERE environment_id = $1', [targetEnvId]);
        }
        
        // Copy routes from source to target
        for (const route of sourceRoutes) {
          await client.query(`
            INSERT INTO routes (environment_id, tenant_id, path, method, target_url, auth_required, rate_limit, timeout, policies)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (environment_id, path, method) 
            DO UPDATE SET 
              target_url = EXCLUDED.target_url,
              auth_required = EXCLUDED.auth_required,
              rate_limit = EXCLUDED.rate_limit,
              timeout = EXCLUDED.timeout,
              policies = EXCLUDED.policies,
              updated_at = CURRENT_TIMESTAMP
          `, [
            targetEnvId, route.tenant_id, route.path, route.method, 
            route.target_url, route.auth_required, route.rate_limit, 
            route.timeout, route.policies
          ]);
        }
      }
      
      // Update deployment status
      await client.query(`
        UPDATE environment_deployments 
        SET status = 'completed', deployed_at = CURRENT_TIMESTAMP 
        WHERE id = $1
      `, [deploymentId]);
      
      await client.query('COMMIT');
      
      return { deploymentId, success: true };
      
    } catch (error) {
      await client.query('ROLLBACK');
      
      // Update deployment status to failed
      if (deploymentId) {
        await client.query(`
          UPDATE environment_deployments 
          SET status = 'failed' 
          WHERE id = $1
        `, [deploymentId]);
      }
      
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get environment configuration
   */
  async getEnvironmentConfig(environmentId) {
    const query = `
      SELECT config FROM environments WHERE id = $1
    `;
    
    const result = await pool.query(query, [environmentId]);
    return result.rows[0]?.config || {};
  }

  /**
   * Get environment analytics
   */
  async getEnvironmentAnalytics(environmentId, options = {}) {
    const { 
      startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), 
      endDate = new Date(),
      tenantId 
    } = options;
    
    let query = `
      SELECT 
        date,
        hour,
        SUM(total_requests) as total_requests,
        SUM(successful_requests) as successful_requests,
        SUM(failed_requests) as failed_requests,
        AVG(avg_response_time) as avg_response_time,
        SUM(total_data_transferred) as total_data_transferred,
        SUM(unique_api_keys) as unique_api_keys
      FROM environment_analytics
      WHERE environment_id = $1 
        AND date >= $2 
        AND date <= $3
    `;
    
    const params = [environmentId, startDate, endDate];
    
    if (tenantId) {
      query += ` AND tenant_id = $4`;
      params.push(tenantId);
    }
    
    query += ` GROUP BY date, hour ORDER BY date, hour`;
    
    const result = await pool.query(query, params);
    return result.rows;
  }

  /**
   * Get deployment history
   */
  async getDeploymentHistory(environmentId, limit = 50) {
    const query = `
      SELECT 
        ed.*,
        u.name as deployed_by_name,
        se.name as source_env_name,
        te.name as target_env_name
      FROM environment_deployments ed
      LEFT JOIN users u ON ed.deployed_by = u.id
      LEFT JOIN environments se ON ed.source_environment_id = se.id
      LEFT JOIN environments te ON ed.target_environment_id = te.id
      WHERE ed.source_environment_id = $1 OR ed.target_environment_id = $1
      ORDER BY ed.created_at DESC
      LIMIT $2
    `;
    
    const result = await pool.query(query, [environmentId, limit]);
    return result.rows;
  }

  /**
   * Switch API key to different environment
   */
  async switchAPIKeyEnvironment(apiKeyId, targetEnvironmentId) {
    const query = `
      UPDATE api_keys 
      SET environment_id = $2, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await pool.query(query, [apiKeyId, targetEnvironmentId]);
    return result.rows[0];
  }

  /**
   * Get environment-specific API keys
   */
  async getEnvironmentAPIKeys(environmentId, tenantId = null) {
    let query = `
      SELECT ak.*, u.name as user_name, t.name as tenant_name
      FROM api_keys ak
      LEFT JOIN users u ON ak.user_id = u.id
      LEFT JOIN tenants t ON u.tenant_id = t.id
      WHERE ak.environment_id = $1 AND ak.is_active = true
    `;
    
    const params = [environmentId];
    
    if (tenantId) {
      query += ` AND t.id = $2`;
      params.push(tenantId);
    }
    
    query += ` ORDER BY ak.created_at DESC`;
    
    const result = await pool.query(query, params);
    return result.rows;
  }
}

module.exports = new EnvironmentService();
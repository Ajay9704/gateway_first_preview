const pg = require('pg');
const crypto = require('crypto');

const { Pool } = pg;

describe('Database Integration Tests', () => {
  let pool;
  let testTenantId;
  let testUserId;

  beforeAll(async () => {
    // Initialize test database connection
    pool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL || process.env.DATABASE_URL,
      max: 5
    });

    // Test database connection
    try {
      await pool.query('SELECT NOW()');
    } catch (error) {
      console.warn('Database not available, skipping integration tests:', error.message);
      return;
    }

    // Create test tenant and user
    const tenantResult = await pool.query(`
      INSERT INTO tenants (name, slug, plan, settings)
      VALUES ('Test Tenant', 'test-tenant', 'free', '{}')
      RETURNING id
    `);
    testTenantId = tenantResult.rows[0].id;

    const userResult = await pool.query(`
      INSERT INTO users (email, name, tenant_id, role)
      VALUES ('test@example.com', 'Test User', $1, 'user')
      RETURNING id
    `, [testTenantId]);
    testUserId = userResult.rows[0].id;
  });

  afterAll(async () => {
    if (pool) {
      // Cleanup test data
      if (testTenantId) {
        await pool.query('DELETE FROM tenants WHERE id = $1', [testTenantId]);
      }
      await pool.end();
    }
  });

  beforeEach(async () => {
    if (!pool) return;
    // Clean up any test data before each test
    await pool.query('DELETE FROM api_keys WHERE tenant_id = $1', [testTenantId]);
    await pool.query('DELETE FROM request_logs WHERE tenant_id = $1', [testTenantId]);
    await pool.query('DELETE FROM usage_billing WHERE tenant_id = $1', [testTenantId]);
  });

  describe('API Key Management', () => {
    it('should create and retrieve API keys', async () => {
      if (!pool) return;

      const keyData = {
        key_hash: crypto.createHash('sha256').update('test-key').digest('hex'),
        name: 'Test API Key',
        user_id: testUserId,
        tenant_id: testTenantId,
        rate_limit: 1000,
        permissions: JSON.stringify(['read', 'write']),
        is_active: true
      };

      // Insert API key
      const insertResult = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, permissions, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, created_at
      `, [
        keyData.key_hash,
        keyData.name,
        keyData.user_id,
        keyData.tenant_id,
        keyData.rate_limit,
        keyData.permissions,
        keyData.is_active
      ]);

      expect(insertResult.rows).toHaveLength(1);
      const apiKeyId = insertResult.rows[0].id;
      expect(apiKeyId).toBeDefined();

      // Retrieve API key
      const selectResult = await pool.query(`
        SELECT ak.*, u.email, u.name as user_name
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
        WHERE ak.key_hash = $1
      `, [keyData.key_hash]);

      expect(selectResult.rows).toHaveLength(1);
      const retrievedKey = selectResult.rows[0];
      expect(retrievedKey.name).toBe(keyData.name);
      expect(retrievedKey.rate_limit).toBe(keyData.rate_limit);
      expect(retrievedKey.email).toBe('test@example.com');
      expect(JSON.parse(retrievedKey.permissions)).toEqual(['read', 'write']);
    });

    it('should update API key properties', async () => {
      if (!pool) return;

      // Create API key
      const keyHash = crypto.createHash('sha256').update('update-test-key').digest('hex');
      const insertResult = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
        VALUES ($1, 'Original Name', $2, $3, 500, true)
        RETURNING id
      `, [keyHash, testUserId, testTenantId]);

      const apiKeyId = insertResult.rows[0].id;

      // Update API key
      await pool.query(`
        UPDATE api_keys 
        SET name = $1, rate_limit = $2, last_used_at = NOW()
        WHERE id = $3
      `, ['Updated Name', 2000, apiKeyId]);

      // Verify update
      const selectResult = await pool.query(`
        SELECT name, rate_limit, last_used_at
        FROM api_keys
        WHERE id = $1
      `, [apiKeyId]);

      const updatedKey = selectResult.rows[0];
      expect(updatedKey.name).toBe('Updated Name');
      expect(updatedKey.rate_limit).toBe(2000);
      expect(updatedKey.last_used_at).toBeDefined();
    });

    it('should handle API key expiration', async () => {
      if (!pool) return;

      const keyHash = crypto.createHash('sha256').update('expiry-test-key').digest('hex');
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago

      // Create expired API key
      await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, expires_at, is_active)
        VALUES ($1, 'Expired Key', $2, $3, $4, true)
      `, [keyHash, testUserId, testTenantId, pastDate]);

      // Query for active, non-expired keys
      const activeResult = await pool.query(`
        SELECT * FROM api_keys
        WHERE key_hash = $1 
        AND is_active = true 
        AND (expires_at IS NULL OR expires_at > NOW())
      `, [keyHash]);

      expect(activeResult.rows).toHaveLength(0);

      // Query for expired keys
      const expiredResult = await pool.query(`
        SELECT * FROM api_keys
        WHERE key_hash = $1 
        AND expires_at < NOW()
      `, [keyHash]);

      expect(expiredResult.rows).toHaveLength(1);
    });
  });

  describe('Request Logging', () => {
    let testApiKeyId;

    beforeEach(async () => {
      if (!pool) return;

      // Create test API key for logging tests
      const keyHash = crypto.createHash('sha256').update('logging-test-key').digest('hex');
      const result = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
        VALUES ($1, 'Logging Test Key', $2, $3, 1000, true)
        RETURNING id
      `, [keyHash, testUserId, testTenantId]);
      
      testApiKeyId = result.rows[0].id;
    });

    it('should log API requests', async () => {
      if (!pool) return;

      const requestData = {
        api_key_id: testApiKeyId,
        tenant_id: testTenantId,
        method: 'GET',
        endpoint: '/api/v1/test',
        status_code: 200,
        response_time: 150,
        request_size: 1024,
        response_size: 2048,
        ip_address: '192.168.1.1',
        user_agent: 'Test Agent'
      };

      // Log request
      const insertResult = await pool.query(`
        INSERT INTO request_logs 
        (api_key_id, tenant_id, method, endpoint, status_code, response_time, 
         request_size, response_size, ip_address, user_agent)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id, timestamp
      `, [
        requestData.api_key_id,
        requestData.tenant_id,
        requestData.method,
        requestData.endpoint,
        requestData.status_code,
        requestData.response_time,
        requestData.request_size,
        requestData.response_size,
        requestData.ip_address,
        requestData.user_agent
      ]);

      expect(insertResult.rows).toHaveLength(1);
      expect(insertResult.rows[0].id).toBeDefined();
      expect(insertResult.rows[0].timestamp).toBeDefined();

      // Retrieve logged request
      const selectResult = await pool.query(`
        SELECT * FROM request_logs WHERE id = $1
      `, [insertResult.rows[0].id]);

      const loggedRequest = selectResult.rows[0];
      expect(loggedRequest.method).toBe(requestData.method);
      expect(loggedRequest.endpoint).toBe(requestData.endpoint);
      expect(loggedRequest.status_code).toBe(requestData.status_code);
      expect(loggedRequest.response_time).toBe(requestData.response_time);
    });

    it('should aggregate request statistics', async () => {
      if (!pool) return;

      // Insert multiple request logs
      const requests = [
        { method: 'GET', endpoint: '/api/v1/users', status_code: 200, response_time: 100 },
        { method: 'GET', endpoint: '/api/v1/users', status_code: 200, response_time: 150 },
        { method: 'GET', endpoint: '/api/v1/users', status_code: 500, response_time: 300 },
        { method: 'POST', endpoint: '/api/v1/users', status_code: 201, response_time: 200 }
      ];

      for (const req of requests) {
        await pool.query(`
          INSERT INTO request_logs 
          (api_key_id, tenant_id, method, endpoint, status_code, response_time)
          VALUES ($1, $2, $3, $4, $5, $6)
        `, [testApiKeyId, testTenantId, req.method, req.endpoint, req.status_code, req.response_time]);
      }

      // Aggregate statistics
      const statsResult = await pool.query(`
        SELECT 
          endpoint,
          method,
          COUNT(*) as total_requests,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as error_count,
          AVG(response_time) as avg_response_time,
          MIN(response_time) as min_response_time,
          MAX(response_time) as max_response_time
        FROM request_logs
        WHERE tenant_id = $1
        GROUP BY endpoint, method
        ORDER BY endpoint, method
      `, [testTenantId]);

      expect(statsResult.rows).toHaveLength(2); // GET and POST for /api/v1/users

      const getStats = statsResult.rows.find(r => r.method === 'GET');
      expect(parseInt(getStats.total_requests)).toBe(3);
      expect(parseInt(getStats.error_count)).toBe(1);
      expect(parseFloat(getStats.avg_response_time)).toBeCloseTo(183.33, 1);

      const postStats = statsResult.rows.find(r => r.method === 'POST');
      expect(parseInt(postStats.total_requests)).toBe(1);
      expect(parseInt(postStats.error_count)).toBe(0);
    });

    it('should handle time-based queries efficiently', async () => {
      if (!pool) return;

      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Insert requests with different timestamps
      await pool.query(`
        INSERT INTO request_logs 
        (api_key_id, tenant_id, method, endpoint, status_code, response_time, timestamp)
        VALUES 
        ($1, $2, 'GET', '/api/recent', 200, 100, $3),
        ($1, $2, 'GET', '/api/old', 200, 100, $4)
      `, [testApiKeyId, testTenantId, oneHourAgo, oneDayAgo]);

      // Query recent requests (last hour)
      const recentResult = await pool.query(`
        SELECT COUNT(*) as count
        FROM request_logs
        WHERE tenant_id = $1 
        AND timestamp >= $2
      `, [testTenantId, oneHourAgo]);

      expect(parseInt(recentResult.rows[0].count)).toBe(1);

      // Query all requests (last day)
      const allResult = await pool.query(`
        SELECT COUNT(*) as count
        FROM request_logs
        WHERE tenant_id = $1 
        AND timestamp >= $2
      `, [testTenantId, oneDayAgo]);

      expect(parseInt(allResult.rows[0].count)).toBe(2);
    });
  });

  describe('Usage Billing', () => {
    let testApiKeyId;

    beforeEach(async () => {
      if (!pool) return;

      const keyHash = crypto.createHash('sha256').update('billing-test-key').digest('hex');
      const result = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, rate_limit, is_active)
        VALUES ($1, 'Billing Test Key', $2, $3, 1000, true)
        RETURNING id
      `, [keyHash, testUserId, testTenantId]);
      
      testApiKeyId = result.rows[0].id;
    });

    it('should track usage billing records', async () => {
      if (!pool) return;

      const billingData = {
        tenant_id: testTenantId,
        api_key_id: testApiKeyId,
        period_start: new Date('2024-01-01'),
        period_end: new Date('2024-01-31'),
        total_requests: 5000,
        billable_requests: 4500,
        overage_requests: 500,
        cost_cents: 2500
      };

      // Insert billing record
      const insertResult = await pool.query(`
        INSERT INTO usage_billing 
        (tenant_id, api_key_id, period_start, period_end, total_requests, 
         billable_requests, overage_requests, cost_cents)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id
      `, [
        billingData.tenant_id,
        billingData.api_key_id,
        billingData.period_start,
        billingData.period_end,
        billingData.total_requests,
        billingData.billable_requests,
        billingData.overage_requests,
        billingData.cost_cents
      ]);

      expect(insertResult.rows).toHaveLength(1);

      // Retrieve billing record
      const selectResult = await pool.query(`
        SELECT * FROM usage_billing WHERE id = $1
      `, [insertResult.rows[0].id]);

      const billing = selectResult.rows[0];
      expect(billing.total_requests).toBe(billingData.total_requests);
      expect(billing.billable_requests).toBe(billingData.billable_requests);
      expect(billing.cost_cents).toBe(billingData.cost_cents);
    });

    it('should calculate monthly usage totals', async () => {
      if (!pool) return;

      // Insert multiple billing records for the same month
      const records = [
        { total_requests: 1000, cost_cents: 500 },
        { total_requests: 1500, cost_cents: 750 },
        { total_requests: 2000, cost_cents: 1000 }
      ];

      for (const record of records) {
        await pool.query(`
          INSERT INTO usage_billing 
          (tenant_id, api_key_id, period_start, period_end, total_requests, cost_cents)
          VALUES ($1, $2, '2024-01-01', '2024-01-31', $3, $4)
        `, [testTenantId, testApiKeyId, record.total_requests, record.cost_cents]);
      }

      // Calculate monthly totals
      const totalResult = await pool.query(`
        SELECT 
          SUM(total_requests) as total_requests,
          SUM(cost_cents) as total_cost_cents,
          COUNT(*) as billing_periods
        FROM usage_billing
        WHERE tenant_id = $1 
        AND period_start >= '2024-01-01'
        AND period_end <= '2024-01-31'
      `, [testTenantId]);

      const totals = totalResult.rows[0];
      expect(parseInt(totals.total_requests)).toBe(4500);
      expect(parseInt(totals.total_cost_cents)).toBe(2250);
      expect(parseInt(totals.billing_periods)).toBe(3);
    });
  });

  describe('Multi-tenant Data Isolation', () => {
    let otherTenantId;
    let otherUserId;

    beforeEach(async () => {
      if (!pool) return;

      // Create another tenant for isolation testing
      const tenantResult = await pool.query(`
        INSERT INTO tenants (name, slug, plan)
        VALUES ('Other Tenant', 'other-tenant', 'pro')
        RETURNING id
      `);
      otherTenantId = tenantResult.rows[0].id;

      const userResult = await pool.query(`
        INSERT INTO users (email, name, tenant_id, role)
        VALUES ('other@example.com', 'Other User', $1, 'user')
        RETURNING id
      `, [otherTenantId]);
      otherUserId = userResult.rows[0].id;
    });

    afterEach(async () => {
      if (!pool || !otherTenantId) return;
      await pool.query('DELETE FROM tenants WHERE id = $1', [otherTenantId]);
    });

    it('should isolate API keys by tenant', async () => {
      if (!pool) return;

      // Create API keys for both tenants
      const key1Hash = crypto.createHash('sha256').update('tenant1-key').digest('hex');
      const key2Hash = crypto.createHash('sha256').update('tenant2-key').digest('hex');

      await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, is_active)
        VALUES 
        ($1, 'Tenant 1 Key', $2, $3, true),
        ($4, 'Tenant 2 Key', $5, $6, true)
      `, [key1Hash, testUserId, testTenantId, key2Hash, otherUserId, otherTenantId]);

      // Query keys for tenant 1
      const tenant1Result = await pool.query(`
        SELECT * FROM api_keys WHERE tenant_id = $1
      `, [testTenantId]);

      expect(tenant1Result.rows).toHaveLength(1);
      expect(tenant1Result.rows[0].name).toBe('Tenant 1 Key');

      // Query keys for tenant 2
      const tenant2Result = await pool.query(`
        SELECT * FROM api_keys WHERE tenant_id = $1
      `, [otherTenantId]);

      expect(tenant2Result.rows).toHaveLength(1);
      expect(tenant2Result.rows[0].name).toBe('Tenant 2 Key');

      // Verify cross-tenant isolation
      const crossTenantResult = await pool.query(`
        SELECT * FROM api_keys 
        WHERE tenant_id = $1 AND key_hash = $2
      `, [testTenantId, key2Hash]);

      expect(crossTenantResult.rows).toHaveLength(0);
    });

    it('should isolate request logs by tenant', async () => {
      if (!pool) return;

      // Create API keys for both tenants
      const key1Result = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, is_active)
        VALUES ('hash1', 'Key 1', $1, $2, true)
        RETURNING id
      `, [testUserId, testTenantId]);

      const key2Result = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, is_active)
        VALUES ('hash2', 'Key 2', $1, $2, true)
        RETURNING id
      `, [otherUserId, otherTenantId]);

      const key1Id = key1Result.rows[0].id;
      const key2Id = key2Result.rows[0].id;

      // Log requests for both tenants
      await pool.query(`
        INSERT INTO request_logs (api_key_id, tenant_id, method, endpoint, status_code, response_time)
        VALUES 
        ($1, $2, 'GET', '/api/tenant1', 200, 100),
        ($3, $4, 'GET', '/api/tenant2', 200, 150)
      `, [key1Id, testTenantId, key2Id, otherTenantId]);

      // Query logs for tenant 1
      const tenant1Logs = await pool.query(`
        SELECT * FROM request_logs WHERE tenant_id = $1
      `, [testTenantId]);

      expect(tenant1Logs.rows).toHaveLength(1);
      expect(tenant1Logs.rows[0].endpoint).toBe('/api/tenant1');

      // Query logs for tenant 2
      const tenant2Logs = await pool.query(`
        SELECT * FROM request_logs WHERE tenant_id = $1
      `, [otherTenantId]);

      expect(tenant2Logs.rows).toHaveLength(1);
      expect(tenant2Logs.rows[0].endpoint).toBe('/api/tenant2');
    });
  });

  describe('Database Performance', () => {
    it('should handle concurrent API key lookups efficiently', async () => {
      if (!pool) return;

      // Create multiple API keys
      const keyPromises = [];
      for (let i = 0; i < 10; i++) {
        const keyHash = crypto.createHash('sha256').update(`perf-key-${i}`).digest('hex');
        keyPromises.push(
          pool.query(`
            INSERT INTO api_keys (key_hash, name, user_id, tenant_id, is_active)
            VALUES ($1, $2, $3, $4, true)
          `, [keyHash, `Performance Key ${i}`, testUserId, testTenantId])
        );
      }
      await Promise.all(keyPromises);

      // Perform concurrent lookups
      const lookupPromises = [];
      const startTime = Date.now();

      for (let i = 0; i < 10; i++) {
        const keyHash = crypto.createHash('sha256').update(`perf-key-${i}`).digest('hex');
        lookupPromises.push(
          pool.query(`
            SELECT ak.*, u.email 
            FROM api_keys ak 
            JOIN users u ON ak.user_id = u.id 
            WHERE ak.key_hash = $1 AND ak.is_active = true
          `, [keyHash])
        );
      }

      const results = await Promise.all(lookupPromises);
      const duration = Date.now() - startTime;

      // All lookups should succeed
      expect(results).toHaveLength(10);
      results.forEach(result => {
        expect(result.rows).toHaveLength(1);
      });

      // Should complete quickly (under 1 second for 10 concurrent lookups)
      expect(duration).toBeLessThan(1000);
    });

    it('should efficiently query large request log datasets', async () => {
      if (!pool) return;

      // Create test API key
      const keyResult = await pool.query(`
        INSERT INTO api_keys (key_hash, name, user_id, tenant_id, is_active)
        VALUES ('large-dataset-key', 'Large Dataset Key', $1, $2, true)
        RETURNING id
      `, [testUserId, testTenantId]);

      const apiKeyId = keyResult.rows[0].id;

      // Insert a large number of request logs
      const batchSize = 100;
      const values = [];
      const params = [];
      let paramIndex = 1;

      for (let i = 0; i < batchSize; i++) {
        values.push(`($${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++}, $${paramIndex++})`);
        params.push(
          apiKeyId,
          testTenantId,
          'GET',
          `/api/test/${i}`,
          200,
          Math.floor(Math.random() * 500) + 50
        );
      }

      const insertQuery = `
        INSERT INTO request_logs (api_key_id, tenant_id, method, endpoint, status_code, response_time)
        VALUES ${values.join(', ')}
      `;

      const insertStart = Date.now();
      await pool.query(insertQuery, params);
      const insertDuration = Date.now() - insertStart;

      // Query with aggregation
      const queryStart = Date.now();
      const aggregateResult = await pool.query(`
        SELECT 
          COUNT(*) as total_requests,
          AVG(response_time) as avg_response_time,
          MIN(response_time) as min_response_time,
          MAX(response_time) as max_response_time,
          COUNT(CASE WHEN status_code >= 400 THEN 1 END) as error_count
        FROM request_logs
        WHERE tenant_id = $1
      `, [testTenantId]);
      const queryDuration = Date.now() - queryStart;

      // Verify results
      expect(parseInt(aggregateResult.rows[0].total_requests)).toBe(batchSize);
      expect(parseFloat(aggregateResult.rows[0].avg_response_time)).toBeGreaterThan(0);

      // Performance expectations
      expect(insertDuration).toBeLessThan(5000); // Batch insert under 5 seconds
      expect(queryDuration).toBeLessThan(1000);  // Aggregate query under 1 second
    });
  });
});
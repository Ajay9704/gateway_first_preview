const tap = require('tap');
const { build } = require('./helper');
const { pool } = require('../src/plugins/database');

tap.test('Multi-Environment Support System', async (t) => {
  const app = await build(t);

  // Test data
  const testEnvironment = {
    name: 'Test Environment',
    slug: 'test-env',
    description: 'Environment for testing',
    config: { debug: true, logging_level: 'debug' }
  };

  const testRoute = {
    path: '/test-api',
    method: 'GET',
    target_url: 'http://localhost:4000/test',
    auth_required: true,
    rate_limit: 100,
    timeout: 5000,
    policies: []
  };

  let createdEnvironment;
  let productionEnvId;

  t.beforeEach(async () => {
    // Get production environment ID
    const prodResult = await pool.query("SELECT id FROM environments WHERE slug = 'production'");
    productionEnvId = prodResult.rows[0]?.id;
  });

  t.test('Environment Management', async (t) => {
    t.test('should get all environments', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/environments',
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.environments);
      t.ok(Array.isArray(data.environments));
      t.ok(data.environments.length >= 3); // dev, staging, production
    });

    t.test('should create new environment', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/environments',
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(testEnvironment)
      });

      t.equal(response.statusCode, 201);
      const data = JSON.parse(response.body);
      t.ok(data.environment);
      t.equal(data.environment.name, testEnvironment.name);
      t.equal(data.environment.slug, testEnvironment.slug);
      t.equal(data.environment.description, testEnvironment.description);
      
      createdEnvironment = data.environment;
    });

    t.test('should get environment by slug', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: `/environments/${testEnvironment.slug}`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.environment);
      t.equal(data.environment.slug, testEnvironment.slug);
    });

    t.test('should update environment', async (t) => {
      const updateData = {
        name: 'Updated Test Environment',
        description: 'Updated description',
        is_active: false,
        config: { debug: false, logging_level: 'info' }
      };

      const response = await app.inject({
        method: 'PUT',
        url: `/environments/${createdEnvironment.id}`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(updateData)
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.equal(data.environment.name, updateData.name);
      t.equal(data.environment.description, updateData.description);
      t.equal(data.environment.is_active, updateData.is_active);
    });

    t.test('should prevent duplicate environment slugs', async (t) => {
      const duplicateEnv = {
        name: 'Duplicate Environment',
        slug: testEnvironment.slug, // Same slug
        description: 'This should fail'
      };

      const response = await app.inject({
        method: 'POST',
        url: '/environments',
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(duplicateEnv)
      });

      t.equal(response.statusCode, 409);
      const data = JSON.parse(response.body);
      t.equal(data.error, 'Conflict');
    });
  });

  t.test('Environment Routes Management', async (t) => {
    t.test('should create route for environment', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: `/environments/${createdEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(testRoute)
      });

      t.equal(response.statusCode, 201);
      const data = JSON.parse(response.body);
      t.ok(data.route);
      t.equal(data.route.path, testRoute.path);
      t.equal(data.route.method, testRoute.method);
      t.equal(data.route.target_url, testRoute.target_url);
      t.equal(data.route.environment_id, createdEnvironment.id);
    });

    t.test('should get environment routes', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: `/environments/${createdEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.routes);
      t.ok(Array.isArray(data.routes));
      t.ok(data.routes.length > 0);
      
      const route = data.routes.find(r => r.path === testRoute.path);
      t.ok(route);
      t.equal(route.method, testRoute.method);
    });

    t.test('should update existing route', async (t) => {
      const updatedRoute = {
        ...testRoute,
        target_url: 'http://localhost:5000/updated-test',
        rate_limit: 200
      };

      const response = await app.inject({
        method: 'POST',
        url: `/environments/${createdEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(updatedRoute)
      });

      t.equal(response.statusCode, 201);
      const data = JSON.parse(response.body);
      t.equal(data.route.target_url, updatedRoute.target_url);
      t.equal(data.route.rate_limit, updatedRoute.rate_limit);
    });
  });

  t.test('Environment Promotion', async (t) => {
    t.test('should promote environment configuration', async (t) => {
      const promotionOptions = {
        includeRoutes: true,
        replaceRoutes: false
      };

      const response = await app.inject({
        method: 'POST',
        url: `/environments/${createdEnvironment.id}/promote/${productionEnvId}`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(promotionOptions)
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.deployment);
      t.ok(data.deployment.deploymentId);
      t.equal(data.deployment.success, true);
    });

    t.test('should get deployment history', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: `/environments/${createdEnvironment.id}/deployments`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.deployments);
      t.ok(Array.isArray(data.deployments));
      t.ok(data.deployments.length > 0);
      
      const deployment = data.deployments[0];
      t.ok(deployment.id);
      t.equal(deployment.source_environment_id, createdEnvironment.id);
      t.equal(deployment.target_environment_id, productionEnvId);
      t.equal(deployment.deployment_type, 'promotion');
    });
  });

  t.test('Environment Analytics', async (t) => {
    t.beforeEach(async () => {
      // Insert test analytics data
      await pool.query(`
        INSERT INTO environment_analytics 
        (environment_id, date, hour, total_requests, successful_requests, failed_requests, avg_response_time, total_data_transferred, unique_api_keys)
        VALUES 
        ($1, CURRENT_DATE, 10, 100, 95, 5, 150.5, 1024000, 5),
        ($1, CURRENT_DATE, 11, 120, 115, 5, 140.2, 1536000, 6)
      `, [createdEnvironment.id]);
    });

    t.test('should get environment analytics', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: `/environments/${createdEnvironment.id}/analytics`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.analytics);
      t.ok(Array.isArray(data.analytics));
      t.ok(data.analytics.length > 0);
      
      const analytics = data.analytics[0];
      t.ok(analytics.total_requests);
      t.ok(analytics.successful_requests);
      t.ok(analytics.failed_requests);
      t.ok(analytics.avg_response_time);
    });

    t.test('should filter analytics by date range', async (t) => {
      const startDate = new Date().toISOString().split('T')[0];
      const endDate = new Date().toISOString().split('T')[0];

      const response = await app.inject({
        method: 'GET',
        url: `/environments/${createdEnvironment.id}/analytics?start_date=${startDate}&end_date=${endDate}`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.analytics);
      t.ok(Array.isArray(data.analytics));
    });
  });

  t.test('API Key Environment Management', async (t) => {
    let testApiKey;

    t.beforeEach(async () => {
      // Create a test API key
      const keyResult = await pool.query(`
        INSERT INTO api_keys (user_id, key_hash, name, environment_id, permissions, rate_limit)
        VALUES (1, 'test-env-key-hash', 'Test Environment Key', $1, '["read", "write"]', 500)
        RETURNING *
      `, [createdEnvironment.id]);
      testApiKey = keyResult.rows[0];
    });

    t.test('should get environment API keys', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: `/environments/${createdEnvironment.id}/api-keys`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.apiKeys);
      t.ok(Array.isArray(data.apiKeys));
      
      const apiKey = data.apiKeys.find(key => key.id === testApiKey.id);
      t.ok(apiKey);
      t.equal(apiKey.environment_id, createdEnvironment.id);
    });

    t.test('should switch API key environment', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: `/api-keys/${testApiKey.id}/switch-environment`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify({
          environment_id: productionEnvId
        })
      });

      t.equal(response.statusCode, 200);
      const data = JSON.parse(response.body);
      t.ok(data.apiKey);
      t.equal(data.apiKey.environment_id, productionEnvId);
    });
  });

  t.test('Environment Isolation', async (t) => {
    let devEnvironment, stagingEnvironment;

    t.beforeEach(async () => {
      // Get dev and staging environments
      const envResult = await pool.query(`
        SELECT * FROM environments WHERE slug IN ('development', 'staging')
        ORDER BY slug
      `);
      devEnvironment = envResult.rows.find(env => env.slug === 'development');
      stagingEnvironment = envResult.rows.find(env => env.slug === 'staging');
    });

    t.test('should isolate routes between environments', async (t) => {
      // Create route in dev environment
      const devRoute = {
        path: '/dev-only-api',
        method: 'GET',
        target_url: 'http://localhost:4000/dev',
        auth_required: true
      };

      await app.inject({
        method: 'POST',
        url: `/environments/${devEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(devRoute)
      });

      // Check dev environment has the route
      const devResponse = await app.inject({
        method: 'GET',
        url: `/environments/${devEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      const devData = JSON.parse(devResponse.body);
      const devRouteExists = devData.routes.some(r => r.path === '/dev-only-api');
      t.ok(devRouteExists, 'Route should exist in dev environment');

      // Check staging environment doesn't have the route
      const stagingResponse = await app.inject({
        method: 'GET',
        url: `/environments/${stagingEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      const stagingData = JSON.parse(stagingResponse.body);
      const stagingRouteExists = stagingData.routes.some(r => r.path === '/dev-only-api');
      t.notOk(stagingRouteExists, 'Route should not exist in staging environment');
    });

    t.test('should isolate analytics between environments', async (t) => {
      // Insert analytics data for different environments
      await pool.query(`
        INSERT INTO environment_analytics 
        (environment_id, date, hour, total_requests, successful_requests, failed_requests, avg_response_time, total_data_transferred, unique_api_keys)
        VALUES 
        ($1, CURRENT_DATE, 12, 50, 48, 2, 120.0, 512000, 3),
        ($2, CURRENT_DATE, 12, 80, 75, 5, 180.0, 768000, 4)
      `, [devEnvironment.id, stagingEnvironment.id]);

      // Get dev analytics
      const devResponse = await app.inject({
        method: 'GET',
        url: `/environments/${devEnvironment.id}/analytics`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      const devData = JSON.parse(devResponse.body);
      t.ok(devData.analytics.length > 0);
      const devAnalytics = devData.analytics.find(a => a.hour === 12);
      t.equal(devAnalytics.total_requests, 50);

      // Get staging analytics
      const stagingResponse = await app.inject({
        method: 'GET',
        url: `/environments/${stagingEnvironment.id}/analytics`,
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      const stagingData = JSON.parse(stagingResponse.body);
      t.ok(stagingData.analytics.length > 0);
      const stagingAnalytics = stagingData.analytics.find(a => a.hour === 12);
      t.equal(stagingAnalytics.total_requests, 80);
    });
  });

  t.test('Error Handling', async (t) => {
    t.test('should handle non-existent environment', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/environments/non-existent',
        headers: {
          'X-API-Key': 'demo-key-123-hash'
        }
      });

      t.equal(response.statusCode, 404);
      const data = JSON.parse(response.body);
      t.equal(data.error, 'Not Found');
    });

    t.test('should handle invalid promotion', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: `/environments/999/promote/1000`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify({})
      });

      t.equal(response.statusCode, 500);
    });

    t.test('should validate route creation', async (t) => {
      const invalidRoute = {
        path: '', // Invalid empty path
        method: 'INVALID', // Invalid method
        target_url: 'not-a-url' // Invalid URL
      };

      const response = await app.inject({
        method: 'POST',
        url: `/environments/${createdEnvironment.id}/routes`,
        headers: {
          'X-API-Key': 'demo-key-123-hash',
          'Content-Type': 'application/json'
        },
        payload: JSON.stringify(invalidRoute)
      });

      t.equal(response.statusCode, 400);
    });
  });

  t.teardown(async () => {
    // Clean up test data
    if (createdEnvironment) {
      await pool.query('DELETE FROM routes WHERE environment_id = $1', [createdEnvironment.id]);
      await pool.query('DELETE FROM environment_analytics WHERE environment_id = $1', [createdEnvironment.id]);
      await pool.query('DELETE FROM environment_deployments WHERE source_environment_id = $1 OR target_environment_id = $1', [createdEnvironment.id]);
      await pool.query('DELETE FROM api_keys WHERE environment_id = $1', [createdEnvironment.id]);
      await pool.query('DELETE FROM environments WHERE id = $1', [createdEnvironment.id]);
    }
  });
});
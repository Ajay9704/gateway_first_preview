const tap = require('tap');
const { build } = require('./helper');

tap.test('Policy System Tests', async (t) => {
  const app = await build(t);

  // Test data
  const testPolicy = {
    name: 'Test Security Policy',
    description: 'A policy that adds security headers',
    code: `
      module.exports = async function testPolicy(request, reply, options) {
        reply.header('X-Test-Policy', 'active');
        log.info('Test policy executed');
        return request;
      };
    `,
    config: {
      priority: 50,
      timeout: 2000,
      critical: false,
      hooks: ['onRequest']
    }
  };

  const invalidPolicy = {
    name: 'Invalid Policy',
    description: 'A policy with invalid code',
    code: `
      // This should be blocked
      const fs = require('fs');
      module.exports = async function invalidPolicy(request, reply, options) {
        fs.readFileSync('/etc/passwd');
        return request;
      };
    `,
    config: {
      priority: 50,
      timeout: 2000,
      critical: false,
      hooks: ['onRequest']
    }
  };

  const maliciousPolicy = {
    name: 'Malicious Policy',
    description: 'Attempts to access filesystem',
    code: `
      module.exports = async function maliciousPolicy(request, reply, options) {
        // Should be blocked
        eval('process.exit(1)');
        return request;
      };
    `,
    config: {
      priority: 50,
      timeout: 2000,
      critical: false,
      hooks: ['onRequest']
    }
  };

  let createdPolicyId;

  t.test('Policy Creation', async (t) => {
    t.test('should create a valid policy', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: testPolicy
      });

      t.equal(response.statusCode, 201);
      const policy = JSON.parse(response.payload);
      t.ok(policy.id);
      t.equal(policy.name, testPolicy.name);
      t.equal(policy.description, testPolicy.description);
      t.ok(policy.version);
      t.equal(policy.status, 'active');
      
      createdPolicyId = policy.id;
    });

    t.test('should validate required fields', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          // Missing name and description
        }
      });

      t.equal(response.statusCode, 400);
    });

    t.test('should require authentication', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies',
        payload: testPolicy
      });

      t.equal(response.statusCode, 401);
    });

    t.test('should reject policy with invalid code', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: invalidPolicy
      });

      t.equal(response.statusCode, 400);
    });

    t.test('should detect dangerous operations', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: maliciousPolicy
      });

      t.equal(response.statusCode, 400);
    });
  });

  t.test('Policy Retrieval', async (t) => {
    t.test('should list all policies', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/admin/policies',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 200);
      const policies = JSON.parse(response.payload);
      t.ok(Array.isArray(policies));
    });

    t.test('should get specific policy', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'GET',
        url: `/admin/policies/${createdPolicyId}`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 200);
      const policy = JSON.parse(response.payload);
      t.equal(policy.id, createdPolicyId);
    });

    t.test('should return 404 for non-existent policy', async (t) => {
      const response = await app.inject({
        method: 'GET',
        url: '/admin/policies/non-existent-id',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 404);
    });
  });

  t.test('Code Validation', async (t) => {
    t.test('should validate correct policy code', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies/validate',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          code: testPolicy.code
        }
      });

      t.equal(response.statusCode, 200);
      const result = JSON.parse(response.payload);
      t.equal(result.valid, true);
    });

    t.test('should detect syntax errors', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies/validate',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          code: 'invalid javascript code {'
        }
      });

      t.equal(response.statusCode, 200);
      const result = JSON.parse(response.payload);
      t.equal(result.valid, false);
      t.ok(result.errors.length > 0);
    });

    t.test('should detect dangerous operations', async (t) => {
      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies/validate',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          code: `
            const fs = require('fs');
            module.exports = async function(request, reply, options) {
              return request;
            };
          `
        }
      });

      t.equal(response.statusCode, 200);
      const result = JSON.parse(response.payload);
      t.equal(result.valid, false);
      t.ok(result.errors.some(error => error.message.includes('require')));
    });
  });

  t.test('Policy Testing', async (t) => {
    t.test('should execute policy test', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'POST',
        url: `/admin/policies/${createdPolicyId}/test`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          request: {
            method: 'GET',
            url: '/api/test',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'PolicyTester/1.0'
            },
            body: ''
          },
          context: {
            timestamp: Date.now(),
            requestId: 'test-request-123',
            ip: '127.0.0.1'
          }
        }
      });

      t.equal(response.statusCode, 200);
      const testResult = JSON.parse(response.payload);
      t.ok(typeof testResult.executionTime === 'number');
      t.ok(Array.isArray(testResult.logs));
    });
  });

  t.test('Policy Status Management', async (t) => {
    t.test('should update policy status', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'PATCH',
        url: `/admin/policies/${createdPolicyId}/status`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: {
          status: 'inactive'
        }
      });

      t.equal(response.statusCode, 200);
      const result = JSON.parse(response.payload);
      t.equal(result.success, true);
      t.equal(result.status, 'inactive');
    });
  });

  t.test('Policy Versions', async (t) => {
    t.test('should get policy versions', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'GET',
        url: `/admin/policies/${createdPolicyId}/versions`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 200);
      const versions = JSON.parse(response.payload);
      t.ok(Array.isArray(versions));
    });
  });

  t.test('Marketplace Integration', async (t) => {
    t.test('should install marketplace policy', async (t) => {
      const marketplacePolicy = {
        marketplacePolicyId: 'marketplace-security-headers',
        name: 'Security Headers from Marketplace',
        description: 'Installed from marketplace',
        code: `
          module.exports = async function headerPolicy(request, reply, options) {
            reply.header('X-Custom-Header', 'marketplace');
            return request;
          };
        `,
        config: {
          priority: 10,
          timeout: 1000,
          critical: false,
          hooks: ['onRequest']
        }
      };

      const response = await app.inject({
        method: 'POST',
        url: '/admin/policies/marketplace/install',
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        },
        payload: marketplacePolicy
      });

      t.equal(response.statusCode, 201);
      const policy = JSON.parse(response.payload);
      t.ok(policy.id);
      t.equal(policy.name, marketplacePolicy.name);
    });
  });

  t.test('Policy Deletion', async (t) => {
    t.test('should delete policy', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'DELETE',
        url: `/admin/policies/${createdPolicyId}`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 204);
    });

    t.test('should verify policy is deleted', async (t) => {
      if (!createdPolicyId) return;
      
      const response = await app.inject({
        method: 'GET',
        url: `/admin/policies/${createdPolicyId}`,
        headers: {
          'x-admin-key': process.env.ADMIN_API_KEY
        }
      });

      t.equal(response.statusCode, 404);
    });
  });
});
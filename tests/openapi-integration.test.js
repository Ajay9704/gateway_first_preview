const tap = require('tap');
const { build } = require('./helper');

tap.test('OpenAPI Integration Tests', async (t) => {
  const app = await build(t);

  // Sample OpenAPI specification for testing
  const sampleOpenAPISpec = {
    openapi: '3.0.0',
    info: {
      title: 'Test API',
      version: '1.0.0',
      description: 'Test API for OpenAPI integration'
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      }
    ],
    paths: {
      '/test/users': {
        get: {
          operationId: 'getUsers',
          summary: 'Get all users',
          tags: ['Users'],
          parameters: [
            {
              name: 'limit',
              in: 'query',
              schema: { type: 'integer', minimum: 1, maximum: 100 },
              required: false
            }
          ],
          responses: {
            '200': {
              description: 'List of users',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      users: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            id: { type: 'integer' },
                            name: { type: 'string' },
                            email: { type: 'string', format: 'email' }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        post: {
          operationId: 'createUser',
          summary: 'Create a new user',
          tags: ['Users'],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name', 'email'],
                  properties: {
                    name: { type: 'string', minLength: 1 },
                    email: { type: 'string', format: 'email' }
                  }
                }
              }
            }
          },
          responses: {
            '201': {
              description: 'User created successfully',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      id: { type: 'integer' },
                      name: { type: 'string' },
                      email: { type: 'string' }
                    }
                  }
                }
              }
            }
          }
        }
      },
      '/test/users/{id}': {
        get: {
          operationId: 'getUserById',
          summary: 'Get user by ID',
          tags: ['Users'],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'integer', minimum: 1 }
            }
          ],
          responses: {
            '200': {
              description: 'User details',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      id: { type: 'integer' },
                      name: { type: 'string' },
                      email: { type: 'string' }
                    }
                  }
                }
              }
            },
            '404': {
              description: 'User not found'
            }
          }
        }
      }
    }
  };

  t.test('OpenAPI Plugin Registration', async (t) => {
    t.ok(app.openapi, 'OpenAPI plugin should be registered');
    t.type(app.openapi.loadSpec, 'function', 'loadSpec method should be available');
    t.type(app.openapi.generateRoutes, 'function', 'generateRoutes method should be available');
    t.type(app.openapi.validateRequest, 'function', 'validateRequest method should be available');
    t.type(app.openapi.validateResponse, 'function', 'validateResponse method should be available');
  });

  t.test('Load OpenAPI Specification', async (t) => {
    const spec = await app.openapi.loadSpec(JSON.stringify(sampleOpenAPISpec), 'test-v1');
    
    t.ok(spec, 'Specification should be loaded');
    t.equal(spec.info.title, 'Test API', 'Specification title should match');
    t.equal(spec.info.version, '1.0.0', 'Specification version should match');
    t.ok(spec.paths, 'Specification should have paths');
    t.ok(spec.paths['/test/users'], 'Specification should have test users path');
  });

  t.test('Generate Routes from OpenAPI Spec', async (t) => {
    // First load the spec
    await app.openapi.loadSpec(JSON.stringify(sampleOpenAPISpec), 'test-v1');
    
    // Generate routes without auto-registration
    const routes = await app.openapi.generateRoutes('test-v1', { autoRegister: false });
    
    t.ok(Array.isArray(routes), 'Routes should be an array');
    t.equal(routes.length, 3, 'Should generate 3 routes');
    
    // Check route details
    const getUsersRoute = routes.find(r => r.operationId === 'getUsers');
    t.ok(getUsersRoute, 'Should have getUsers route');
    t.equal(getUsersRoute.method, 'GET', 'getUsers should be GET method');
    t.equal(getUsersRoute.url, '/test/users', 'getUsers should have correct URL');
    
    const createUserRoute = routes.find(r => r.operationId === 'createUser');
    t.ok(createUserRoute, 'Should have createUser route');
    t.equal(createUserRoute.method, 'POST', 'createUser should be POST method');
    
    const getUserByIdRoute = routes.find(r => r.operationId === 'getUserById');
    t.ok(getUserByIdRoute, 'Should have getUserById route');
    t.equal(getUserByIdRoute.url, '/test/users/:id', 'getUserById should have parameterized URL');
  });

  t.test('Request Validation', async (t) => {
    // Load spec first
    await app.openapi.loadSpec(JSON.stringify(sampleOpenAPISpec), 'test-v1');
    
    t.test('Valid request validation', async (t) => {
      const validation = app.openapi.validateRequest(
        'POST',
        '/test/users',
        {
          params: {},
          query: {},
          headers: { 'content-type': 'application/json' },
          body: {
            name: 'John Doe',
            email: 'john@example.com'
          }
        },
        'test-v1'
      );
      
      t.ok(validation.valid, 'Valid request should pass validation');
    });

    t.test('Invalid request validation - missing required field', async (t) => {
      const validation = app.openapi.validateRequest(
        'POST',
        '/test/users',
        {
          params: {},
          query: {},
          headers: { 'content-type': 'application/json' },
          body: {
            name: 'John Doe'
            // missing email
          }
        },
        'test-v1'
      );
      
      t.notOk(validation.valid, 'Invalid request should fail validation');
      t.ok(validation.message, 'Should have validation error message');
    });

    t.test('Path parameter validation', async (t) => {
      const validation = app.openapi.validateRequest(
        'GET',
        '/test/users/:id',
        {
          params: { id: '123' },
          query: {},
          headers: {},
          body: null
        },
        'test-v1'
      );
      
      t.ok(validation.valid, 'Valid path parameter should pass validation');
    });
  });

  t.test('Response Validation', async (t) => {
    // Load spec first
    await app.openapi.loadSpec(JSON.stringify(sampleOpenAPISpec), 'test-v1');
    
    t.test('Valid response validation', async (t) => {
      const validation = app.openapi.validateResponse(
        'GET',
        '/test/users',
        200,
        {
          users: [
            {
              id: 1,
              name: 'John Doe',
              email: 'john@example.com'
            }
          ]
        },
        'test-v1'
      );
      
      t.ok(validation.valid, 'Valid response should pass validation');
    });
  });

  t.test('Version Management', async (t) => {
    // Load multiple versions
    await app.openapi.loadSpec(JSON.stringify(sampleOpenAPISpec), 'v1');
    
    const modifiedSpec = { ...sampleOpenAPISpec };
    modifiedSpec.info.version = '2.0.0';
    await app.openapi.loadSpec(JSON.stringify(modifiedSpec), 'v2');
    
    const versions = app.openapi.getVersions();
    t.ok(versions.includes('v1'), 'Should have v1');
    t.ok(versions.includes('v2'), 'Should have v2');
    t.ok(versions.includes('test-v1'), 'Should have test-v1 from previous tests');
  });

  t.test('OpenAPI Manager Methods', async (t) => {
    const manager = app.openapi.getManager();
    
    t.ok(manager, 'Should get OpenAPI manager instance');
    t.type(manager.parseSpec, 'function', 'Manager should have parseSpec method');
    t.type(manager.generateRoutes, 'function', 'Manager should have generateRoutes method');
    t.type(manager.validateRequest, 'function', 'Manager should have validateRequest method');
  });

  t.test('Path Conversion', async (t) => {
    const manager = app.openapi.getManager();
    
    // Test OpenAPI path to Fastify path conversion
    t.equal(
      manager.convertPathToFastify('/users/{id}'),
      '/users/:id',
      'Should convert OpenAPI path parameters to Fastify format'
    );
    
    t.equal(
      manager.convertPathToFastify('/users/{userId}/posts/{postId}'),
      '/users/:userId/posts/:postId',
      'Should convert multiple path parameters'
    );
  });

  t.test('Error Handling', async (t) => {
    t.test('Invalid OpenAPI specification', async (t) => {
      try {
        await app.openapi.loadSpec('invalid json', 'invalid');
        t.fail('Should throw error for invalid JSON');
      } catch (error) {
        t.ok(error.message.includes('Invalid OpenAPI specification'), 'Should have appropriate error message');
      }
    });

    t.test('Non-existent version', async (t) => {
      const spec = app.openapi.getSpec('non-existent');
      t.notOk(spec, 'Should return undefined for non-existent version');
    });

    t.test('Validation for non-existent route', async (t) => {
      const validation = app.openapi.validateRequest(
        'GET',
        '/non-existent',
        {},
        'test-v1'
      );
      
      t.ok(validation.valid, 'Should return valid for non-existent route (no schema to validate against)');
    });
  });

  await app.close();
});

tap.test('OpenAPI Admin Routes Tests', async (t) => {
  const app = await build(t);
  
  const adminKey = process.env.ADMIN_API_KEY || 'admin-super-secret-key-change-in-production';
  
  const sampleSpec = {
    openapi: '3.0.0',
    info: {
      title: 'Admin Test API',
      version: '1.0.0'
    },
    paths: {
      '/admin-test': {
        get: {
          operationId: 'adminTest',
          summary: 'Admin test endpoint',
          responses: {
            '200': {
              description: 'Success'
            }
          }
        }
      }
    }
  };

  t.test('Upload OpenAPI Specification', async (t) => {
    const response = await app.inject({
      method: 'POST',
      url: '/admin/openapi/specs',
      headers: {
        'X-Admin-Key': adminKey,
        'Content-Type': 'application/json'
      },
      payload: {
        spec: JSON.stringify(sampleSpec),
        version: 'admin-test-v1',
        autoGenerateRoutes: false
      }
    });

    t.equal(response.statusCode, 201, 'Should create specification successfully');
    
    const result = JSON.parse(response.payload);
    t.equal(result.version, 'admin-test-v1', 'Should return correct version');
    t.equal(result.info.title, 'Admin Test API', 'Should return correct title');
    t.equal(result.paths, 1, 'Should have 1 path');
  });

  t.test('Get OpenAPI Specification', async (t) => {
    // First upload a spec
    await app.inject({
      method: 'POST',
      url: '/admin/openapi/specs',
      headers: {
        'X-Admin-Key': adminKey,
        'Content-Type': 'application/json'
      },
      payload: {
        spec: JSON.stringify(sampleSpec),
        version: 'get-test-v1',
        autoGenerateRoutes: false
      }
    });

    // Then retrieve it
    const response = await app.inject({
      method: 'GET',
      url: '/admin/openapi/specs/get-test-v1',
      headers: {
        'X-Admin-Key': adminKey
      }
    });

    t.equal(response.statusCode, 200, 'Should retrieve specification successfully');
    
    const result = JSON.parse(response.payload);
    t.equal(result.version, 'get-test-v1', 'Should return correct version');
    t.ok(result.specification, 'Should return specification');
  });

  t.test('List OpenAPI Specifications', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/admin/openapi/specs',
      headers: {
        'X-Admin-Key': adminKey
      }
    });

    t.equal(response.statusCode, 200, 'Should list specifications successfully');
    
    const result = JSON.parse(response.payload);
    t.ok(Array.isArray(result.specifications), 'Should return array of specifications');
  });

  t.test('Generate Routes from Specification', async (t) => {
    // First upload a spec
    await app.inject({
      method: 'POST',
      url: '/admin/openapi/specs',
      headers: {
        'X-Admin-Key': adminKey,
        'Content-Type': 'application/json'
      },
      payload: {
        spec: JSON.stringify(sampleSpec),
        version: 'route-test-v1',
        autoGenerateRoutes: false
      }
    });

    // Then generate routes
    const response = await app.inject({
      method: 'POST',
      url: '/admin/openapi/specs/route-test-v1/routes',
      headers: {
        'X-Admin-Key': adminKey,
        'Content-Type': 'application/json'
      },
      payload: {
        autoRegister: false
      }
    });

    t.equal(response.statusCode, 200, 'Should generate routes successfully');
    
    const result = JSON.parse(response.payload);
    t.ok(Array.isArray(result.routes), 'Should return array of routes');
    t.equal(result.routes.length, 1, 'Should generate 1 route');
    t.equal(result.routes[0].operationId, 'adminTest', 'Should have correct operation ID');
  });

  t.test('Validate Request', async (t) => {
    const response = await app.inject({
      method: 'POST',
      url: '/admin/openapi/validate/request',
      headers: {
        'X-Admin-Key': adminKey,
        'Content-Type': 'application/json'
      },
      payload: {
        method: 'GET',
        path: '/admin-test',
        version: 'admin-test-v1',
        requestData: {
          params: {},
          query: {},
          headers: {},
          body: null
        }
      }
    });

    t.equal(response.statusCode, 200, 'Should validate request successfully');
    
    const result = JSON.parse(response.payload);
    t.type(result.valid, 'boolean', 'Should return validation result');
  });

  t.test('Get Sync Status', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/admin/openapi/sync-status',
      headers: {
        'X-Admin-Key': adminKey
      }
    });

    t.equal(response.statusCode, 200, 'Should get sync status successfully');
    
    const result = JSON.parse(response.payload);
    t.ok(Array.isArray(result.versions), 'Should return array of version statuses');
  });

  t.test('Authentication Required', async (t) => {
    const response = await app.inject({
      method: 'GET',
      url: '/admin/openapi/specs'
    });

    t.equal(response.statusCode, 401, 'Should require authentication');
  });

  await app.close();
});
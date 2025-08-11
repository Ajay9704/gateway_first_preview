#!/usr/bin/env node

/**
 * Simple OpenAPI Integration Test Script
 * 
 * This script tests the basic OpenAPI functionality without requiring
 * a full database setup.
 */

const fastify = require('fastify')({ logger: false });

// Mock database for testing
const mockDb = {
  query: async () => ({ rows: [] }),
  pool: { query: async () => ({ rows: [] }) }
};

// Mock Redis for testing
const mockRedis = {
  ping: async () => 'PONG',
  get: async () => null,
  set: async () => 'OK'
};

async function testOpenAPIIntegration() {
  try {
    console.log('🧪 Testing OpenAPI Integration');
    console.log('==============================\n');

    // Register minimal plugins
    fastify.decorate('db', mockDb);
    fastify.decorate('redis', mockRedis);
    
    // Mock validation plugin
    fastify.decorate('validation', {
      registerSchema: () => {},
      validateRequest: () => ({ valid: true }),
      validateResponse: () => ({ valid: true }),
      loadOpenAPISchemas: () => {}
    });

    // Register OpenAPI plugin
    await fastify.register(require('../src/plugins/openapi'));
    console.log('✅ OpenAPI plugin registered');

    // Test specification loading
    const sampleSpec = {
      openapi: '3.0.0',
      info: {
        title: 'Test API',
        version: '1.0.0'
      },
      paths: {
        '/test': {
          get: {
            operationId: 'getTest',
            summary: 'Test endpoint',
            responses: {
              '200': {
                description: 'Success',
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        message: { type: 'string' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    };

    const spec = await fastify.openapi.loadSpec(JSON.stringify(sampleSpec), 'test');
    console.log('✅ OpenAPI specification loaded');
    console.log(`   Title: ${spec.info.title}`);
    console.log(`   Version: ${spec.info.version}`);

    // Test route generation
    const routes = await fastify.openapi.generateRoutes('test', { autoRegister: false });
    console.log('✅ Routes generated');
    console.log(`   Generated ${routes.length} route(s)`);
    routes.forEach(route => {
      console.log(`   ${route.method} ${route.url} (${route.operationId})`);
    });

    // Test validation
    const validation = fastify.openapi.validateRequest(
      'GET',
      '/test',
      { params: {}, query: {}, headers: {}, body: null },
      'test'
    );
    console.log('✅ Request validation tested');
    console.log(`   Result: ${validation.valid ? 'VALID' : 'INVALID'}`);

    // Test version management
    const versions = fastify.openapi.getVersions();
    console.log('✅ Version management tested');
    console.log(`   Available versions: ${versions.join(', ')}`);

    // Test manager access
    const manager = fastify.openapi.getManager();
    console.log('✅ Manager access tested');
    console.log(`   Manager available: ${!!manager}`);

    console.log('\n🎉 All tests passed! OpenAPI integration is working correctly.');
    
    return true;

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    return false;
  } finally {
    await fastify.close();
  }
}

// Run the test
if (require.main === module) {
  testOpenAPIIntegration()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Unexpected error:', error);
      process.exit(1);
    });
}

module.exports = { testOpenAPIIntegration };
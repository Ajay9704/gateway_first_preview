async function openApiRoutes(fastify, options) {
  
  // Upload and parse OpenAPI specification
  fastify.post('/admin/openapi/specs', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Upload and parse OpenAPI specification',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string', description: 'Admin API Key' }
        },
        required: ['X-Admin-Key']
      },
      body: {
        type: 'object',
        required: ['spec'],
        properties: {
          spec: { 
            type: 'string',
            description: 'OpenAPI specification in JSON or YAML format'
          },
          version: { 
            type: 'string', 
            default: 'v1',
            description: 'API version identifier'
          },
          autoGenerateRoutes: {
            type: 'boolean',
            default: true,
            description: 'Automatically generate routes from specification'
          }
        }
      },
      response: {
        201: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            version: { type: 'string' },
            info: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                version: { type: 'string' },
                description: { type: 'string' }
              }
            },
            paths: { type: 'number' },
            routes: { type: 'number' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { spec, version = 'v1', autoGenerateRoutes = true } = request.body;
    
    try {
      // Parse and validate the OpenAPI specification
      const parsedSpec = await fastify.openapi.loadSpec(spec, version);
      
      let routeCount = 0;
      if (autoGenerateRoutes) {
        const routes = await fastify.openapi.generateRoutes(version);
        routeCount = routes.length;
      }

      // Store specification in database for persistence
      await fastify.db.pool.query(`
        INSERT INTO openapi_specs (version, specification, created_at, updated_at)
        VALUES ($1, $2, NOW(), NOW())
        ON CONFLICT (version) 
        DO UPDATE SET specification = $2, updated_at = NOW()
      `, [version, JSON.stringify(parsedSpec)]);

      reply.code(201).send({
        message: 'OpenAPI specification loaded successfully',
        version: version,
        info: parsedSpec.info,
        paths: Object.keys(parsedSpec.paths || {}).length,
        routes: routeCount
      });
      
    } catch (error) {
      fastify.log.error('Failed to load OpenAPI specification:', error);
      reply.code(400).send({
        error: 'Bad Request',
        message: error.message
      });
    }
  });

  // Get OpenAPI specification
  fastify.get('/admin/openapi/specs/:version', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Get OpenAPI specification by version',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      params: {
        type: 'object',
        properties: {
          version: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            version: { type: 'string' },
            specification: { type: 'object' },
            createdAt: { type: 'string' },
            updatedAt: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { version } = request.params;
    
    try {
      // Get from memory first
      const spec = fastify.openapi.getSpec(version);
      if (spec) {
        return {
          version: version,
          specification: spec,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      }

      // Fallback to database
      const result = await fastify.db.pool.query(
        'SELECT * FROM openapi_specs WHERE version = $1',
        [version]
      );

      if (result.rows.length === 0) {
        reply.code(404).send({
          error: 'Not Found',
          message: `OpenAPI specification version '${version}' not found`
        });
        return;
      }

      const row = result.rows[0];
      return {
        version: row.version,
        specification: row.specification,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
      
    } catch (error) {
      fastify.log.error('Failed to get OpenAPI specification:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve OpenAPI specification'
      });
    }
  });

  // List all OpenAPI specifications
  fastify.get('/admin/openapi/specs', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'List all OpenAPI specifications',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            specifications: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  version: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  apiVersion: { type: 'string' },
                  paths: { type: 'number' },
                  createdAt: { type: 'string' },
                  updatedAt: { type: 'string' }
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      // Get from memory
      const versions = fastify.openapi.getVersions();
      const memorySpecs = versions.map(version => {
        const spec = fastify.openapi.getSpec(version);
        return {
          version: version,
          title: spec.info?.title || 'Unknown',
          description: spec.info?.description || '',
          apiVersion: spec.info?.version || '1.0.0',
          paths: Object.keys(spec.paths || {}).length,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      });

      // Get from database
      const result = await fastify.db.pool.query(`
        SELECT version, specification, created_at, updated_at 
        FROM openapi_specs 
        ORDER BY updated_at DESC
      `);

      const dbSpecs = result.rows.map(row => ({
        version: row.version,
        title: row.specification.info?.title || 'Unknown',
        description: row.specification.info?.description || '',
        apiVersion: row.specification.info?.version || '1.0.0',
        paths: Object.keys(row.specification.paths || {}).length,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      }));

      // Merge and deduplicate
      const allSpecs = new Map();
      [...memorySpecs, ...dbSpecs].forEach(spec => {
        allSpecs.set(spec.version, spec);
      });

      return {
        specifications: Array.from(allSpecs.values())
      };
      
    } catch (error) {
      fastify.log.error('Failed to list OpenAPI specifications:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve OpenAPI specifications'
      });
    }
  });

  // Generate routes from OpenAPI specification
  fastify.post('/admin/openapi/specs/:version/routes', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Generate routes from OpenAPI specification',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      params: {
        type: 'object',
        properties: {
          version: { type: 'string' }
        }
      },
      body: {
        type: 'object',
        properties: {
          autoRegister: {
            type: 'boolean',
            default: true,
            description: 'Automatically register routes with Fastify'
          }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            version: { type: 'string' },
            routes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  method: { type: 'string' },
                  url: { type: 'string' },
                  operationId: { type: 'string' },
                  summary: { type: 'string' },
                  tags: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { version } = request.params;
    const { autoRegister = true } = request.body;
    
    try {
      const routes = await fastify.openapi.generateRoutes(version, { autoRegister });
      
      // Store route configurations in database
      for (const route of routes) {
        await fastify.db.pool.query(`
          INSERT INTO openapi_routes (version, method, path, operation_id, summary, tags, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
          ON CONFLICT (version, method, path)
          DO UPDATE SET operation_id = $4, summary = $5, tags = $6, updated_at = NOW()
        `, [
          version,
          route.method,
          route.url,
          route.operationId,
          route.summary,
          JSON.stringify(route.tags)
        ]);
      }

      return {
        message: `Generated ${routes.length} routes from OpenAPI specification`,
        version: version,
        routes: routes.map(route => ({
          method: route.method,
          url: route.url,
          operationId: route.operationId,
          summary: route.summary,
          tags: route.tags
        }))
      };
      
    } catch (error) {
      fastify.log.error('Failed to generate routes:', error);
      reply.code(400).send({
        error: 'Bad Request',
        message: error.message
      });
    }
  });

  // Validate request against OpenAPI schema
  fastify.post('/admin/openapi/validate/request', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Validate request against OpenAPI schema',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      body: {
        type: 'object',
        required: ['method', 'path', 'requestData'],
        properties: {
          method: { type: 'string' },
          path: { type: 'string' },
          version: { type: 'string', default: 'v1' },
          requestData: {
            type: 'object',
            properties: {
              params: { type: 'object' },
              query: { type: 'object' },
              headers: { type: 'object' },
              body: {}
            }
          }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            valid: { type: 'boolean' },
            error: { type: 'string' },
            message: { type: 'string' },
            details: { type: 'array' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { method, path, version = 'v1', requestData } = request.body;
    
    try {
      const validation = fastify.openapi.validateRequest(method, path, requestData, version);
      
      return {
        valid: validation.valid,
        error: validation.error,
        message: validation.message,
        details: validation.details
      };
      
    } catch (error) {
      fastify.log.error('Request validation error:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to validate request'
      });
    }
  });

  // Get OpenAPI documentation sync status
  fastify.get('/admin/openapi/sync-status', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Get OpenAPI documentation sync status',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      response: {
        200: {
          type: 'object',
          properties: {
            versions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  version: { type: 'string' },
                  lastSync: { type: 'string' },
                  status: { type: 'string' },
                  routes: { type: 'number' },
                  errors: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const versions = fastify.openapi.getVersions();
      const syncStatus = [];

      for (const version of versions) {
        const spec = fastify.openapi.getSpec(version);
        const manager = fastify.openapi.getManager();
        const versionData = manager.versions.get(version);

        syncStatus.push({
          version: version,
          lastSync: versionData?.createdAt?.toISOString() || new Date().toISOString(),
          status: 'synced',
          routes: versionData?.routes?.size || 0,
          errors: []
        });
      }

      return { versions: syncStatus };
      
    } catch (error) {
      fastify.log.error('Failed to get sync status:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to retrieve sync status'
      });
    }
  });

  // Sync OpenAPI documentation
  fastify.post('/admin/openapi/sync', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      description: 'Sync OpenAPI documentation with external source',
      tags: ['OpenAPI Management'],
      headers: {
        type: 'object',
        properties: {
          'X-Admin-Key': { type: 'string' }
        },
        required: ['X-Admin-Key']
      },
      body: {
        type: 'object',
        properties: {
          version: { type: 'string', default: 'v1' },
          source: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['url', 'file', 'git'] },
              location: { type: 'string' },
              credentials: { type: 'object' }
            }
          }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            version: { type: 'string' },
            syncedAt: { type: 'string' },
            changes: {
              type: 'object',
              properties: {
                added: { type: 'number' },
                modified: { type: 'number' },
                removed: { type: 'number' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { version = 'v1', source } = request.body;
    
    try {
      let specContent;
      
      // Fetch specification from source
      if (source?.type === 'url') {
        const axios = require('axios');
        const response = await axios.get(source.location);
        specContent = response.data;
      } else if (source?.type === 'file') {
        const fs = require('fs').promises;
        specContent = await fs.readFile(source.location, 'utf8');
      } else {
        throw new Error('Unsupported source type or missing source');
      }

      // Update specification
      const updatedSpec = await fastify.openapi.updateSpec(specContent, version);
      
      // Generate new routes
      const routes = await fastify.openapi.generateRoutes(version);

      // Update database
      await fastify.db.pool.query(`
        UPDATE openapi_specs 
        SET specification = $1, updated_at = NOW() 
        WHERE version = $2
      `, [JSON.stringify(updatedSpec), version]);

      return {
        message: 'OpenAPI documentation synced successfully',
        version: version,
        syncedAt: new Date().toISOString(),
        changes: {
          added: routes.length,
          modified: 0,
          removed: 0
        }
      };
      
    } catch (error) {
      fastify.log.error('Failed to sync OpenAPI documentation:', error);
      reply.code(400).send({
        error: 'Bad Request',
        message: error.message
      });
    }
  });

}

module.exports = openApiRoutes;
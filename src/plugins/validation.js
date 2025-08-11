const fp = require('fastify-plugin');
const Ajv = require('ajv');
const addFormats = require('ajv-formats');

async function validationPlugin(fastify, options) {
  
  // Initialize AJV with formats
  const ajv = new Ajv({ allErrors: true, removeAdditional: true });
  addFormats(ajv);

  // Store API schemas
  const apiSchemas = new Map();

  fastify.decorate('validation', {
    // Register API schema
    registerSchema(path, method, schema) {
      const key = `${method.toUpperCase()}:${path}`;
      apiSchemas.set(key, {
        request: schema.request ? ajv.compile(schema.request) : null,
        response: schema.response ? ajv.compile(schema.response) : null
      });
    },

    // Validate request
    validateRequest(path, method, data) {
      const key = `${method.toUpperCase()}:${path}`;
      const schema = apiSchemas.get(key);
      
      if (!schema || !schema.request) {
        return { valid: true };
      }

      const valid = schema.request(data);
      return {
        valid,
        errors: schema.request.errors
      };
    },

    // Validate response
    validateResponse(path, method, data) {
      const key = `${method.toUpperCase()}:${path}`;
      const schema = apiSchemas.get(key);
      
      if (!schema || !schema.response) {
        return { valid: true };
      }

      const valid = schema.response(data);
      return {
        valid,
        errors: schema.response.errors
      };
    },

    // Load schemas from OpenAPI spec
    loadOpenAPISchemas(spec) {
      if (!spec.paths) return;

      Object.keys(spec.paths).forEach(path => {
        const pathItem = spec.paths[path];
        
        Object.keys(pathItem).forEach(method => {
          if (['get', 'post', 'put', 'delete', 'patch'].includes(method)) {
            const operation = pathItem[method];
            
            const schemas = {};
            
            // Request body schema
            if (operation.requestBody && operation.requestBody.content) {
              const content = operation.requestBody.content['application/json'];
              if (content && content.schema) {
                schemas.request = content.schema;
              }
            }

            // Response schema (200 response)
            if (operation.responses && operation.responses['200']) {
              const response = operation.responses['200'];
              if (response.content && response.content['application/json']) {
                schemas.response = response.content['application/json'].schema;
              }
            }

            if (schemas.request || schemas.response) {
              this.registerSchema(path, method, schemas);
            }
          }
        });
      });
    }
  });

  // Request validation middleware
  fastify.decorate('validateRequestBody', async function(request, reply) {
    if (!request.body) return;

    const validation = fastify.validation.validateRequest(
      request.routerPath || request.url,
      request.method,
      request.body
    );

    if (!validation.valid) {
      reply.code(400).send({
        error: 'Bad Request',
        message: 'Request validation failed',
        details: validation.errors?.map(err => ({
          field: err.instancePath || err.schemaPath,
          message: err.message,
          value: err.data
        }))
      });
      return;
    }
  });

  // Response validation middleware (development only)
  if (process.env.NODE_ENV === 'development') {
    fastify.addHook('onSend', async (request, reply, payload) => {
      if (reply.statusCode === 200 && payload) {
        try {
          const data = JSON.parse(payload);
          const validation = fastify.validation.validateResponse(
            request.routerPath || request.url,
            request.method,
            data
          );

          if (!validation.valid) {
            fastify.log.warn('Response validation failed:', {
              path: request.url,
              method: request.method,
              errors: validation.errors
            });
          }
        } catch (error) {
          // Ignore JSON parse errors for non-JSON responses
        }
      }
      return payload;
    });
  }

  // Load example OpenAPI schemas
  const exampleSchemas = {
    paths: {
      '/secure-data': {
        get: {
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['message', 'user', 'data'],
                    properties: {
                      message: { type: 'string' },
                      user: {
                        type: 'object',
                        properties: {
                          id: { type: 'number' },
                          email: { type: 'string', format: 'email' },
                          name: { type: 'string' },
                          tenant_id: { type: 'number' }
                        }
                      },
                      data: {
                        type: 'object',
                        properties: {
                          secret: { type: 'string' },
                          timestamp: { type: 'string', format: 'date-time' },
                          permissions: { type: 'array', items: { type: 'string' } }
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
      '/admin/api-keys': {
        post: {
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['user_id', 'name'],
                  properties: {
                    user_id: { type: 'number', minimum: 1 },
                    name: { type: 'string', minLength: 1, maxLength: 255 },
                    permissions: { 
                      type: 'array', 
                      items: { type: 'string' },
                      default: ['read']
                    },
                    rate_limit: { type: 'number', minimum: 1, maximum: 10000, default: 1000 },
                    expires_in_days: { type: 'number', minimum: 1, maximum: 3650, default: 365 }
                  }
                }
              }
            }
          }
        }
      }
    }
  };

  // Load the example schemas
  fastify.validation.loadOpenAPISchemas(exampleSchemas);

  fastify.log.info('Validation plugin registered successfully');
}

module.exports = fp(validationPlugin);
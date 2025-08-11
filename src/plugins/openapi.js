const fp = require('fastify-plugin');
const SwaggerParser = require('@apidevtools/swagger-parser');
const fs = require('fs').promises;
const path = require('path');
const yaml = require('yaml');

async function openApiPlugin(fastify, options) {
  
  // Store OpenAPI specifications and related data
  const openApiSpecs = new Map();
  const routeConfigs = new Map();
  const versionedSpecs = new Map();

  // OpenAPI specification parser and validator
  class OpenAPIManager {
    constructor() {
      this.specs = new Map();
      this.routes = new Map();
      this.versions = new Map();
    }

    // Parse and validate OpenAPI specification
    async parseSpec(specContent, version = 'v1') {
      try {
        let spec;
        
        // Handle different input formats
        if (typeof specContent === 'string') {
          if (specContent.trim().startsWith('{')) {
            spec = JSON.parse(specContent);
          } else {
            spec = yaml.parse(specContent);
          }
        } else {
          spec = specContent;
        }

        // Validate the specification
        const validatedSpec = await SwaggerParser.validate(spec);
        
        // Store the specification
        this.specs.set(version, validatedSpec);
        this.versions.set(version, {
          spec: validatedSpec,
          createdAt: new Date(),
          routes: new Map()
        });

        fastify.log.info(`OpenAPI specification ${version} parsed and validated successfully`);
        return validatedSpec;
        
      } catch (error) {
        fastify.log.error(`Failed to parse OpenAPI specification: ${error.message}`);
        throw new Error(`Invalid OpenAPI specification: ${error.message}`);
      }
    }

    // Load OpenAPI specification from file
    async loadSpecFromFile(filePath, version = 'v1') {
      try {
        const content = await fs.readFile(filePath, 'utf8');
        return await this.parseSpec(content, version);
      } catch (error) {
        fastify.log.error(`Failed to load OpenAPI spec from file: ${error.message}`);
        throw error;
      }
    }

    // Generate routes from OpenAPI specification
    generateRoutes(version = 'v1') {
      const spec = this.specs.get(version);
      if (!spec || !spec.paths) {
        throw new Error(`No OpenAPI specification found for version ${version}`);
      }

      const routes = [];
      const versionData = this.versions.get(version);

      Object.keys(spec.paths).forEach(pathPattern => {
        const pathItem = spec.paths[pathPattern];
        
        // Handle path-level parameters
        const pathParameters = pathItem.parameters || [];

        Object.keys(pathItem).forEach(method => {
          if (['get', 'post', 'put', 'delete', 'patch', 'head', 'options'].includes(method)) {
            const operation = pathItem[method];
            
            // Convert OpenAPI path to Fastify path format
            const fastifyPath = this.convertPathToFastify(pathPattern);
            
            // Generate route configuration
            const routeConfig = {
              method: method.toUpperCase(),
              url: fastifyPath,
              operationId: operation.operationId,
              summary: operation.summary,
              description: operation.description,
              tags: operation.tags || [],
              parameters: [...pathParameters, ...(operation.parameters || [])],
              requestBody: operation.requestBody,
              responses: operation.responses,
              security: operation.security || spec.security,
              version: version,
              originalPath: pathPattern
            };

            routes.push(routeConfig);
            versionData.routes.set(`${method.toUpperCase()}:${fastifyPath}`, routeConfig);
          }
        });
      });

      fastify.log.info(`Generated ${routes.length} routes from OpenAPI specification ${version}`);
      return routes;
    }

    // Convert OpenAPI path parameters to Fastify format
    convertPathToFastify(openApiPath) {
      return openApiPath.replace(/{([^}]+)}/g, ':$1');
    }

    // Get route configuration
    getRouteConfig(method, path, version = 'v1') {
      const versionData = this.versions.get(version);
      if (!versionData) return null;
      
      const key = `${method.toUpperCase()}:${path}`;
      return versionData.routes.get(key);
    }

    // Get all versions
    getVersions() {
      return Array.from(this.versions.keys());
    }

    // Get specification for version
    getSpec(version = 'v1') {
      return this.specs.get(version);
    }

    // Update specification
    async updateSpec(specContent, version = 'v1') {
      const oldSpec = this.specs.get(version);
      const newSpec = await this.parseSpec(specContent, version);
      
      // Generate new routes
      const newRoutes = this.generateRoutes(version);
      
      // Emit update event
      fastify.emit('openapi:spec-updated', {
        version,
        oldSpec,
        newSpec,
        routes: newRoutes
      });

      return newSpec;
    }

    // Validate request against OpenAPI schema
    validateRequest(method, path, requestData, version = 'v1') {
      const routeConfig = this.getRouteConfig(method, path, version);
      if (!routeConfig) {
        return { valid: true, message: 'No schema found for validation' };
      }

      try {
        // Validate path parameters
        if (routeConfig.parameters) {
          const pathParams = routeConfig.parameters.filter(p => p.in === 'path');
          for (const param of pathParams) {
            if (param.required && !requestData.params[param.name]) {
              return {
                valid: false,
                error: 'MISSING_PATH_PARAMETER',
                message: `Missing required path parameter: ${param.name}`
              };
            }
          }

          // Validate query parameters
          const queryParams = routeConfig.parameters.filter(p => p.in === 'query');
          for (const param of queryParams) {
            if (param.required && !requestData.query[param.name]) {
              return {
                valid: false,
                error: 'MISSING_QUERY_PARAMETER',
                message: `Missing required query parameter: ${param.name}`
              };
            }
          }
        }

        // Validate request body
        if (routeConfig.requestBody && requestData.body) {
          const contentType = requestData.headers['content-type'] || 'application/json';
          const mediaType = routeConfig.requestBody.content[contentType];
          
          if (mediaType && mediaType.schema) {
            const validation = fastify.validation.validateRequest(path, method, requestData.body);
            if (!validation.valid) {
              return {
                valid: false,
                error: 'INVALID_REQUEST_BODY',
                message: 'Request body validation failed',
                details: validation.errors
              };
            }
          }
        }

        return { valid: true };
        
      } catch (error) {
        fastify.log.error('Request validation error:', error);
        return {
          valid: false,
          error: 'VALIDATION_ERROR',
          message: error.message
        };
      }
    }

    // Validate response against OpenAPI schema
    validateResponse(method, path, statusCode, responseData, version = 'v1') {
      const routeConfig = this.getRouteConfig(method, path, version);
      if (!routeConfig || !routeConfig.responses) {
        return { valid: true, message: 'No response schema found' };
      }

      try {
        const responseSchema = routeConfig.responses[statusCode.toString()];
        if (!responseSchema) {
          return { valid: true, message: `No schema for status code ${statusCode}` };
        }

        if (responseSchema.content && responseSchema.content['application/json']) {
          const validation = fastify.validation.validateResponse(path, method, responseData);
          if (!validation.valid) {
            return {
              valid: false,
              error: 'INVALID_RESPONSE',
              message: 'Response validation failed',
              details: validation.errors
            };
          }
        }

        return { valid: true };
        
      } catch (error) {
        fastify.log.error('Response validation error:', error);
        return {
          valid: false,
          error: 'VALIDATION_ERROR',
          message: error.message
        };
      }
    }
  }

  // Initialize OpenAPI manager
  const openApiManager = new OpenAPIManager();

  // Decorate fastify with OpenAPI functionality
  fastify.decorate('openapi', {
    // Parse and load OpenAPI specification
    async loadSpec(specContent, version = 'v1') {
      const spec = await openApiManager.parseSpec(specContent, version);
      
      // Load schemas into validation plugin
      if (fastify.validation && fastify.validation.loadOpenAPISchemas) {
        fastify.validation.loadOpenAPISchemas(spec);
      }
      
      return spec;
    },

    // Load specification from file
    async loadSpecFromFile(filePath, version = 'v1') {
      return await openApiManager.loadSpecFromFile(filePath, version);
    },

    // Generate and register routes from OpenAPI spec
    async generateRoutes(version = 'v1', options = {}) {
      const routes = openApiManager.generateRoutes(version);
      
      if (options.autoRegister !== false) {
        // Auto-register routes with Fastify
        for (const route of routes) {
          await this.registerOpenApiRoute(route, version);
        }
      }
      
      return routes;
    },

    // Register a single OpenAPI route
    async registerOpenApiRoute(routeConfig, version = 'v1') {
      const { method, url, operationId, summary, description, tags } = routeConfig;
      
      // Create Fastify route schema
      const schema = {
        description: description || summary,
        tags: tags,
        operationId: operationId
      };

      // Add parameters to schema
      if (routeConfig.parameters) {
        const pathParams = routeConfig.parameters.filter(p => p.in === 'path');
        const queryParams = routeConfig.parameters.filter(p => p.in === 'query');
        const headerParams = routeConfig.parameters.filter(p => p.in === 'header');

        if (pathParams.length > 0) {
          schema.params = {
            type: 'object',
            properties: {},
            required: []
          };
          pathParams.forEach(param => {
            schema.params.properties[param.name] = param.schema || { type: 'string' };
            if (param.required) {
              schema.params.required.push(param.name);
            }
          });
        }

        if (queryParams.length > 0) {
          schema.querystring = {
            type: 'object',
            properties: {},
            required: []
          };
          queryParams.forEach(param => {
            schema.querystring.properties[param.name] = param.schema || { type: 'string' };
            if (param.required) {
              schema.querystring.required.push(param.name);
            }
          });
        }

        if (headerParams.length > 0) {
          schema.headers = {
            type: 'object',
            properties: {},
            required: []
          };
          headerParams.forEach(param => {
            schema.headers.properties[param.name] = param.schema || { type: 'string' };
            if (param.required) {
              schema.headers.required.push(param.name);
            }
          });
        }
      }

      // Add request body schema
      if (routeConfig.requestBody) {
        const content = routeConfig.requestBody.content['application/json'];
        if (content && content.schema) {
          schema.body = content.schema;
        }
      }

      // Add response schemas
      if (routeConfig.responses) {
        schema.response = {};
        Object.keys(routeConfig.responses).forEach(statusCode => {
          const response = routeConfig.responses[statusCode];
          if (response.content && response.content['application/json']) {
            schema.response[statusCode] = response.content['application/json'].schema;
          }
        });
      }

      // Default handler that returns method not implemented
      const handler = async (request, reply) => {
        reply.code(501).send({
          error: 'Not Implemented',
          message: `Handler for ${method} ${url} not implemented`,
          operationId: operationId
        });
      };

      // Register the route
      fastify.route({
        method: method,
        url: url,
        schema: schema,
        preHandler: [
          // OpenAPI validation middleware
          async (request, reply) => {
            const validation = openApiManager.validateRequest(
              request.method,
              request.routerPath || request.url,
              {
                params: request.params,
                query: request.query,
                headers: request.headers,
                body: request.body
              },
              version
            );

            if (!validation.valid) {
              reply.code(400).send({
                error: validation.error || 'Bad Request',
                message: validation.message,
                details: validation.details
              });
              return;
            }
          }
        ],
        handler: handler
      });

      fastify.log.info(`Registered OpenAPI route: ${method} ${url}`);
    },

    // Get OpenAPI manager instance
    getManager() {
      return openApiManager;
    },

    // Get specification
    getSpec(version = 'v1') {
      return openApiManager.getSpec(version);
    },

    // Get all versions
    getVersions() {
      return openApiManager.getVersions();
    },

    // Update specification
    async updateSpec(specContent, version = 'v1') {
      return await openApiManager.updateSpec(specContent, version);
    },

    // Validate request
    validateRequest(method, path, requestData, version = 'v1') {
      return openApiManager.validateRequest(method, path, requestData, version);
    },

    // Validate response
    validateResponse(method, path, statusCode, responseData, version = 'v1') {
      return openApiManager.validateResponse(method, path, statusCode, responseData, version);
    }
  });

  // Add hooks for automatic validation
  fastify.addHook('preHandler', async (request, reply) => {
    // Skip validation for non-OpenAPI routes
    if (!request.routeOptions || !request.routeOptions.schema || !request.routeOptions.schema.operationId) {
      return;
    }

    // OpenAPI validation is handled in the route preHandler
  });

  // Response validation hook (development mode only)
  if (process.env.NODE_ENV === 'development') {
    fastify.addHook('onSend', async (request, reply, payload) => {
      if (request.routeOptions && request.routeOptions.schema && request.routeOptions.schema.operationId) {
        try {
          const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
          const validation = openApiManager.validateResponse(
            request.method,
            request.routerPath || request.url,
            reply.statusCode,
            data
          );

          if (!validation.valid) {
            fastify.log.warn('OpenAPI response validation failed:', {
              method: request.method,
              path: request.url,
              statusCode: reply.statusCode,
              error: validation.error,
              message: validation.message
            });
          }
        } catch (error) {
          // Ignore validation errors for non-JSON responses
        }
      }
      return payload;
    });
  }

  // Load example OpenAPI specification if provided
  if (options.specFile) {
    try {
      await fastify.openapi.loadSpecFromFile(options.specFile, options.version || 'v1');
      if (options.autoGenerateRoutes !== false) {
        await fastify.openapi.generateRoutes(options.version || 'v1');
      }
    } catch (error) {
      fastify.log.error(`Failed to load OpenAPI spec from ${options.specFile}:`, error);
    }
  }

  fastify.log.info('OpenAPI plugin registered successfully');
}

module.exports = fp(openApiPlugin);
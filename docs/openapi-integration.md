# OpenAPI Integration

The API Gateway provides comprehensive OpenAPI 3.0 integration, allowing you to automatically generate routes, validate requests/responses, and manage API documentation from OpenAPI specifications.

## Features

- **OpenAPI Specification Parsing**: Parse and validate OpenAPI 3.0 specifications
- **Automatic Route Generation**: Generate Fastify routes from OpenAPI paths
- **Request/Response Validation**: Validate incoming requests and outgoing responses
- **API Versioning**: Support multiple API versions with separate specifications
- **Documentation Sync**: Keep API documentation in sync with specifications
- **Admin Management**: Upload, manage, and sync OpenAPI specifications via admin API

## Quick Start

### 1. Register the OpenAPI Plugin

```javascript
const fastify = require('fastify')();

// Register the OpenAPI plugin
await fastify.register(require('./src/plugins/openapi'));
```

### 2. Load an OpenAPI Specification

```javascript
// Load from string
const spec = await fastify.openapi.loadSpec(specContent, 'v1');

// Load from file
const spec = await fastify.openapi.loadSpecFromFile('./api-spec.yaml', 'v1');### 
3. Generate Routes

```javascript
// Generate routes automatically
const routes = await fastify.openapi.generateRoutes('v1');

// Generate without auto-registration
const routes = await fastify.openapi.generateRoutes('v1', { autoRegister: false });
```

### 4. Validate Requests

```javascript
const validation = fastify.openapi.validateRequest(
  'POST',
  '/api/users',
  {
    params: {},
    query: {},
    headers: { 'content-type': 'application/json' },
    body: { name: 'John', email: 'john@example.com' }
  },
  'v1'
);

if (!validation.valid) {
  console.log('Validation failed:', validation.message);
}
```

## API Reference

### Plugin Methods

#### `fastify.openapi.loadSpec(specContent, version)`
Parse and load an OpenAPI specification.

- `specContent` (string): OpenAPI specification in JSON or YAML format
- `version` (string): Version identifier (default: 'v1')
- Returns: Parsed and validated OpenAPI specification

#### `fastify.openapi.loadSpecFromFile(filePath, version)`
Load OpenAPI specification from file.

- `filePath` (string): Path to OpenAPI specification file
- `version` (string): Version identifier (default: 'v1')
- Returns: Parsed and validated OpenAPI specification

#### `fastify.openapi.generateRoutes(version, options)`
Generate Fastify routes from OpenAPI specification.

- `version` (string): Version identifier (default: 'v1')
- `options` (object): Generation options
  - `autoRegister` (boolean): Automatically register routes with Fastify (default: true)
- Returns: Array of generated route configurations

#### `fastify.openapi.validateRequest(method, path, requestData, version)`
Validate request against OpenAPI schema.

- `method` (string): HTTP method
- `path` (string): Request path
- `requestData` (object): Request data to validate
- `version` (string): API version (default: 'v1')
- Returns: Validation result object

#### `fastify.openapi.validateResponse(method, path, statusCode, responseData, version)`
Validate response against OpenAPI schema.

- `method` (string): HTTP method
- `path` (string): Request path
- `statusCode` (number): HTTP status code
- `responseData` (object): Response data to validate
- `version` (string): API version (default: 'v1')
- Returns: Validation result object

#### `fastify.openapi.getVersions()`
Get all loaded API versions.

- Returns: Array of version identifiers

#### `fastify.openapi.getSpec(version)`
Get OpenAPI specification for a version.

- `version` (string): Version identifier
- Returns: OpenAPI specification object

#### `fastify.openapi.updateSpec(specContent, version)`
Update an existing OpenAPI specification.

- `specContent` (string): New OpenAPI specification
- `version` (string): Version identifier
- Returns: Updated OpenAPI specification

## Admin API

The OpenAPI integration provides admin endpoints for managing specifications:

### Upload Specification
```http
POST /admin/openapi/specs
X-Admin-Key: your-admin-key
Content-Type: application/json

{
  "spec": "openapi: 3.0.0\n...",
  "version": "v1",
  "autoGenerateRoutes": true
}
```

### Get Specification
```http
GET /admin/openapi/specs/v1
X-Admin-Key: your-admin-key
```

### List All Specifications
```http
GET /admin/openapi/specs
X-Admin-Key: your-admin-key
```

### Generate Routes
```http
POST /admin/openapi/specs/v1/routes
X-Admin-Key: your-admin-key
Content-Type: application/json

{
  "autoRegister": true
}
```

### Validate Request
```http
POST /admin/openapi/validate/request
X-Admin-Key: your-admin-key
Content-Type: application/json

{
  "method": "POST",
  "path": "/api/users",
  "version": "v1",
  "requestData": {
    "body": { "name": "John", "email": "john@example.com" }
  }
}
```

### Sync Documentation
```http
POST /admin/openapi/sync
X-Admin-Key: your-admin-key
Content-Type: application/json

{
  "version": "v1",
  "source": {
    "type": "url",
    "location": "https://api.example.com/openapi.yaml"
  }
}
```

## Configuration

### Plugin Options

```javascript
await fastify.register(require('./src/plugins/openapi'), {
  specFile: './api-spec.yaml',    // Auto-load specification file
  version: 'v1',                  // Default version
  autoGenerateRoutes: true        // Auto-generate routes on load
});
```

### Environment Variables

- `NODE_ENV`: When set to 'development', enables response validation logging

## Validation

### Request Validation
The plugin automatically validates:
- Path parameters
- Query parameters
- Request headers
- Request body (JSON)

### Response Validation
In development mode, the plugin validates:
- Response body against OpenAPI schema
- Status codes defined in specification

### Error Handling
Validation errors return structured responses:

```json
{
  "error": "Bad Request",
  "message": "Request validation failed",
  "details": [
    {
      "field": "/name",
      "message": "must be string",
      "value": 123
    }
  ]
}
```

## API Versioning

The plugin supports multiple API versions:

```javascript
// Load different versions
await fastify.openapi.loadSpec(specV1, 'v1');
await fastify.openapi.loadSpec(specV2, 'v2');

// Generate routes for specific version
await fastify.openapi.generateRoutes('v1');
await fastify.openapi.generateRoutes('v2');

// Validate against specific version
const result = fastify.openapi.validateRequest('POST', '/users', data, 'v2');
```

## Examples

### Basic Usage
See `examples/openapi-usage.js` for a complete example.

### Sample OpenAPI Specification
See `examples/sample-openapi.yaml` for a sample specification.

### Running the Example
```bash
node examples/openapi-usage.js
```

## Database Schema

The plugin creates the following database tables:

- `openapi_specs`: Stores OpenAPI specifications
- `openapi_routes`: Stores generated route configurations
- `openapi_validation_logs`: Logs validation results

## Testing

Run the OpenAPI integration tests:

```bash
npm test tests/openapi-integration.test.js
```

## Troubleshooting

### Common Issues

1. **Invalid OpenAPI Specification**
   - Ensure your specification follows OpenAPI 3.0 format
   - Use online validators to check syntax

2. **Route Generation Fails**
   - Check that paths are properly defined
   - Ensure operation IDs are unique

3. **Validation Errors**
   - Verify request/response schemas match your data
   - Check required fields and data types

4. **Database Connection Issues**
   - Ensure PostgreSQL is running
   - Check database connection string

### Debug Mode

Enable debug logging:

```javascript
const fastify = require('fastify')({ logger: { level: 'debug' } });
```

## Performance Considerations

- Specifications are cached in memory for fast access
- Validation schemas are compiled once and reused
- Database queries are optimized with indexes
- Consider using Redis for distributed caching in production

## Security

- Admin endpoints require authentication
- Specifications are validated before storage
- Request validation prevents malformed data
- Response validation (development only) prevents data leaks
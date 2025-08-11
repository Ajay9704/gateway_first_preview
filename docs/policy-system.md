# Custom Policy and Plugin System

## Overview

The Custom Policy and Plugin System provides a comprehensive framework for creating, managing, and executing custom business logic within the API Gateway. This system allows developers to extend gateway functionality through secure, sandboxed JavaScript policies that can be applied at various points in the request/response lifecycle.

## Architecture

### Core Components

1. **Policy Engine** (`src/plugins/policyEngine.js`)
   - Manages policy lifecycle and execution
   - Provides secure sandboxed execution environment
   - Handles policy registration, validation, and execution
   - Supports multiple execution hooks (onRequest, onResponse, onError)

2. **Policy Routes** (`src/routes/policies.js`)
   - RESTful API for policy management
   - CRUD operations for policies
   - Policy testing and validation endpoints
   - Version management and deployment

3. **Admin Dashboard** (`admin-dashboard/src/pages/Policies/`)
   - Web interface for policy management
   - Code editor with syntax highlighting
   - Policy testing and debugging tools
   - Marketplace integration

4. **Database Schema** (`sql/migrations/009_policy_system.sql`)
   - Policy metadata and versioning
   - Execution logs and performance metrics
   - Template and marketplace integration

## Features

### 1. Secure Policy Execution

- **Sandboxed Environment**: Policies run in a secure VM context with limited access
- **Dangerous Operation Detection**: Prevents access to filesystem, network, and system resources
- **Timeout Protection**: Configurable execution timeouts prevent infinite loops
- **Error Handling**: Graceful error handling with detailed logging

### 2. Policy Lifecycle Management

- **Version Control**: Automatic versioning with change tracking
- **Deployment Management**: Environment-specific deployments
- **Rollback Support**: Easy rollback to previous versions
- **Status Management**: Active/inactive/draft status control

### 3. Development Tools

- **Code Editor**: Syntax highlighting and validation
- **Policy Tester**: Interactive testing with mock requests
- **Template System**: Pre-built policy templates
- **Marketplace**: Community-driven policy sharing

### 4. Performance Monitoring

- **Execution Metrics**: Response time, throughput, error rates
- **Resource Usage**: Memory and CPU monitoring
- **Analytics Dashboard**: Real-time performance visualization
- **Alerting**: Threshold-based alerts and notifications

## Policy Development

### Basic Policy Structure

```javascript
// Basic policy template
module.exports = async function policyName(request, reply, options) {
  // Policy logic here
  
  // Access configuration
  const config = options.config || {};
  
  // Log information
  log.info('Policy executed');
  
  // Modify request/response
  reply.header('X-Custom-Header', 'value');
  
  // Return request to continue processing
  return request;
  
  // Or return Response to stop processing
  // return new Response('Custom response', { status: 200 });
};
```

### Available Context

Policies have access to a secure context with the following utilities:

#### Request/Reply Objects
- `request`: Fastify request object with method, url, headers, body
- `reply`: Fastify reply object for setting headers and status codes
- `options`: Policy configuration and metadata

#### Utility Functions
- `log.info()`, `log.warn()`, `log.error()`: Logging functions
- `crypto.randomUUID()`, `crypto.createHash()`: Cryptographic utilities
- `validate.email()`, `validate.url()`, `validate.uuid()`: Validation helpers
- `parseJSON()`: Safe JSON parsing

#### Response Constructor
```javascript
// Return custom response
return new Response('Error message', {
  status: 400,
  headers: {
    'Content-Type': 'application/json'
  }
});
```

### Policy Configuration

```javascript
{
  "priority": 100,        // Execution order (lower = earlier)
  "timeout": 5000,        // Execution timeout in milliseconds
  "critical": false,      // Stop execution chain on error
  "hooks": ["onRequest"],  // Lifecycle hooks to register
  "customConfig": {       // Custom configuration options
    "maxRetries": 3,
    "enableLogging": true
  }
}
```

### Lifecycle Hooks

1. **onRequest**: Executed before request processing
   - Validate requests
   - Add authentication
   - Apply rate limiting

2. **onResponse**: Executed before sending response
   - Transform responses
   - Add headers
   - Log metrics

3. **onError**: Executed when errors occur
   - Custom error handling
   - Error logging
   - Fallback responses

4. **onTimeout**: Executed on request timeouts
   - Timeout handling
   - Cleanup operations

## Security Model

### Sandboxing

Policies run in a secure VM context with restricted access:

- **No File System Access**: Cannot read/write files
- **No Network Access**: Cannot make external requests
- **No Process Access**: Cannot access system processes
- **No Module Loading**: Cannot require external modules
- **Limited Globals**: Only safe JavaScript globals available

### Validation

All policy code is validated before execution:

- **Syntax Validation**: JavaScript syntax checking
- **Security Scanning**: Detection of dangerous patterns
- **Resource Limits**: Memory and execution time limits
- **Code Analysis**: Static analysis for security issues

### Dangerous Operations Blocked

- `require()` and `import` statements
- File system operations (`fs.*`)
- Network operations (`http.*`, `https.*`)
- Process operations (`process.*`, `child_process.*`)
- Eval and Function constructors
- Timer functions (`setTimeout`, `setInterval`)

## API Reference

### Policy Management

#### Create Policy
```http
POST /admin/policies
Content-Type: application/json
Authorization: x-admin-key

{
  "name": "Security Headers",
  "description": "Adds security headers to responses",
  "code": "module.exports = async function...",
  "config": {
    "priority": 10,
    "timeout": 1000,
    "critical": false,
    "hooks": ["onResponse"]
  }
}
```

#### List Policies
```http
GET /admin/policies
Authorization: x-admin-key
```

#### Get Policy
```http
GET /admin/policies/{policyId}
Authorization: x-admin-key
```

#### Update Policy
```http
PUT /admin/policies/{policyId}
Content-Type: application/json
Authorization: x-admin-key

{
  "name": "Updated Policy",
  "code": "module.exports = async function..."
}
```

#### Delete Policy
```http
DELETE /admin/policies/{policyId}
Authorization: x-admin-key
```

#### Update Policy Status
```http
PATCH /admin/policies/{policyId}/status
Content-Type: application/json
Authorization: x-admin-key

{
  "status": "inactive"
}
```

### Policy Testing

#### Test Policy
```http
POST /admin/policies/{policyId}/test
Content-Type: application/json
Authorization: x-admin-key

{
  "request": {
    "method": "GET",
    "url": "/api/test",
    "headers": {
      "Content-Type": "application/json"
    },
    "body": ""
  },
  "context": {
    "timestamp": 1640995200000,
    "requestId": "test-123",
    "ip": "127.0.0.1"
  }
}
```

#### Validate Policy Code
```http
POST /admin/policies/validate
Content-Type: application/json
Authorization: x-admin-key

{
  "code": "module.exports = async function..."
}
```

### Version Management

#### Get Policy Versions
```http
GET /admin/policies/{policyId}/versions
Authorization: x-admin-key
```

#### Get Policy Statistics
```http
GET /admin/policies/{policyId}/stats?timeRange=24h
Authorization: x-admin-key
```

### Marketplace

#### Install Marketplace Policy
```http
POST /admin/policies/marketplace/install
Content-Type: application/json
Authorization: x-admin-key

{
  "marketplacePolicyId": "security-headers",
  "name": "Security Headers",
  "description": "Installed from marketplace",
  "code": "module.exports = async function...",
  "config": {}
}
```

## Policy Templates

### Security Headers Policy
```javascript
module.exports = async function securityHeaders(request, reply, options) {
  // Add security headers
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('X-XSS-Protection', '1; mode=block');
  reply.header('Strict-Transport-Security', 'max-age=31536000');
  
  // Content Security Policy
  const csp = config.csp || "default-src 'self'";
  reply.header('Content-Security-Policy', csp);
  
  log.info('Security headers added');
  return request;
};
```

### Request Validation Policy
```javascript
module.exports = async function validateRequest(request, reply, options) {
  // Validate Content-Type for POST/PUT
  if (['POST', 'PUT'].includes(request.method)) {
    const contentType = request.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      return new Response('Content-Type must be application/json', { 
        status: 400 
      });
    }
  }
  
  // Validate required headers
  const requiredHeaders = config.requiredHeaders || [];
  for (const header of requiredHeaders) {
    if (!request.headers[header.toLowerCase()]) {
      return new Response(`Missing required header: ${header}`, { 
        status: 400 
      });
    }
  }
  
  log.info('Request validation passed');
  return request;
};
```

### Rate Limiting Policy
```javascript
module.exports = async function customRateLimit(request, reply, options) {
  const clientIP = request.ip;
  const limit = config.limit || 100;
  const windowMs = config.windowMs || 60000;
  
  // Add rate limit headers
  reply.header('X-RateLimit-Limit', limit);
  reply.header('X-RateLimit-Window', windowMs);
  
  // In production, integrate with Redis for distributed rate limiting
  log.info(`Rate limit check for ${clientIP}: limit=${limit}`);
  
  return request;
};
```

## Best Practices

### Policy Development

1. **Keep Policies Simple**: Focus on single responsibility
2. **Use Configuration**: Make policies configurable through config object
3. **Handle Errors Gracefully**: Always handle potential errors
4. **Log Appropriately**: Use appropriate log levels
5. **Test Thoroughly**: Use the policy tester before deployment

### Performance

1. **Minimize Execution Time**: Keep policies lightweight
2. **Avoid Blocking Operations**: Use async/await properly
3. **Cache When Possible**: Cache expensive computations
4. **Monitor Metrics**: Track execution time and error rates

### Security

1. **Validate Inputs**: Always validate request data
2. **Sanitize Outputs**: Sanitize data before logging
3. **Use Safe Defaults**: Provide secure default configurations
4. **Regular Updates**: Keep policies updated with security patches

### Deployment

1. **Test in Staging**: Always test in non-production environment
2. **Gradual Rollout**: Deploy to small percentage of traffic first
3. **Monitor Closely**: Watch metrics after deployment
4. **Have Rollback Plan**: Be prepared to rollback if issues occur

## Troubleshooting

### Common Issues

1. **Policy Not Executing**
   - Check policy status (active/inactive)
   - Verify hook configuration
   - Check execution logs

2. **Validation Errors**
   - Review dangerous operation detection
   - Check JavaScript syntax
   - Verify module.exports structure

3. **Performance Issues**
   - Check execution timeout settings
   - Review policy complexity
   - Monitor resource usage

4. **Integration Problems**
   - Verify database connectivity
   - Check authentication configuration
   - Review plugin registration

### Debugging

1. **Use Policy Tester**: Test policies in isolation
2. **Check Logs**: Review execution logs for errors
3. **Monitor Metrics**: Watch performance metrics
4. **Version Control**: Use version history for rollbacks

## Migration Guide

### From Basic Plugins

1. **Extract Logic**: Move plugin logic to policy code
2. **Update Configuration**: Convert plugin config to policy config
3. **Test Thoroughly**: Verify functionality matches
4. **Deploy Gradually**: Migrate traffic gradually

### Database Migration

The policy system requires database schema updates:

```sql
-- Run migration
npm run migrate

-- Or manually apply
psql -d gateway -f sql/migrations/009_policy_system.sql
```

## Monitoring and Alerting

### Key Metrics

- **Execution Time**: Average, P95, P99 response times
- **Error Rate**: Percentage of failed executions
- **Throughput**: Policies executed per second
- **Resource Usage**: Memory and CPU consumption

### Alerts

- Policy execution failures > 5%
- Average execution time > 100ms
- Policy timeout rate > 1%
- Memory usage > 80%

### Dashboards

The admin dashboard provides real-time monitoring:

- Policy execution statistics
- Performance trends
- Error analysis
- Resource utilization

## Support and Community

### Documentation
- API Reference: `/docs/api`
- Policy Examples: `/docs/examples`
- Best Practices: `/docs/best-practices`

### Community
- Policy Marketplace: Share and discover policies
- GitHub Issues: Report bugs and request features
- Discord: Community support and discussions

### Professional Support
- Enterprise support available
- Custom policy development services
- Training and consulting
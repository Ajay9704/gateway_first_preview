# Multi-Environment Support System

This document describes the multi-environment support system implemented for the Professional API Gateway Interface.

## Overview

The multi-environment support system allows you to manage multiple environments (development, staging, production) with isolated configurations, routes, API keys, and analytics. This enables proper development workflows with environment promotion and deployment capabilities.

## Features

### 1. Environment Management
- **CRUD Operations**: Create, read, update, and delete environments
- **Environment Configuration**: Each environment has its own configuration settings
- **Environment Status**: Enable/disable environments as needed
- **Default Environments**: Comes with development, staging, and production environments

### 2. Environment Isolation
- **Route Isolation**: Each environment has its own set of routes
- **API Key Isolation**: API keys are scoped to specific environments
- **Analytics Isolation**: Metrics and analytics are tracked per environment
- **Configuration Isolation**: Environment-specific settings and policies

### 3. Environment Promotion
- **Configuration Promotion**: Promote configurations from one environment to another
- **Route Promotion**: Copy routes between environments
- **Deployment Tracking**: Track all promotions with detailed history
- **Rollback Support**: Ability to rollback deployments if needed

### 4. Environment Analytics
- **Per-Environment Metrics**: Track requests, response times, and errors per environment
- **Comparative Analytics**: Compare performance across environments
- **Environment-Specific Dashboards**: Dedicated analytics views for each environment
- **Historical Data**: Maintain analytics history for trend analysis

### 5. Admin Dashboard Integration
- **Environment Switcher**: Easy switching between environments in the UI
- **Environment Management Interface**: Full CRUD interface for environments
- **Promotion Workflows**: Visual promotion interface with options
- **Deployment History**: View all deployment activities and their status

## Database Schema

### Core Tables

#### environments
```sql
CREATE TABLE environments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### routes
```sql
CREATE TABLE routes (
    id SERIAL PRIMARY KEY,
    environment_id INTEGER REFERENCES environments(id) NOT NULL,
    tenant_id INTEGER REFERENCES tenants(id),
    path VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    target_url VARCHAR(500) NOT NULL,
    auth_required BOOLEAN DEFAULT true,
    rate_limit INTEGER,
    timeout INTEGER DEFAULT 30000,
    policies JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### environment_deployments
```sql
CREATE TABLE environment_deployments (
    id SERIAL PRIMARY KEY,
    source_environment_id INTEGER REFERENCES environments(id) NOT NULL,
    target_environment_id INTEGER REFERENCES environments(id) NOT NULL,
    deployment_type VARCHAR(50) NOT NULL,
    config_snapshot JSONB NOT NULL,
    routes_snapshot JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    deployed_by INTEGER REFERENCES users(id),
    deployed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### environment_analytics
```sql
CREATE TABLE environment_analytics (
    id SERIAL PRIMARY KEY,
    environment_id INTEGER REFERENCES environments(id) NOT NULL,
    tenant_id INTEGER REFERENCES tenants(id),
    date DATE NOT NULL,
    hour INTEGER NOT NULL CHECK (hour >= 0 AND hour <= 23),
    total_requests INTEGER DEFAULT 0,
    successful_requests INTEGER DEFAULT 0,
    failed_requests INTEGER DEFAULT 0,
    avg_response_time DECIMAL(10,2) DEFAULT 0,
    total_data_transferred BIGINT DEFAULT 0,
    unique_api_keys INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(environment_id, tenant_id, date, hour)
);
```

## API Endpoints

### Environment Management

#### Get All Environments
```http
GET /environments
Authorization: X-API-Key: {admin-key}
```

#### Get Environment by Slug
```http
GET /environments/{slug}
Authorization: X-API-Key: {admin-key}
```

#### Create Environment
```http
POST /environments
Authorization: X-API-Key: {admin-key}
Content-Type: application/json

{
  "name": "Development",
  "slug": "development",
  "description": "Development environment",
  "config": {
    "debug": true,
    "logging_level": "debug"
  }
}
```

#### Update Environment
```http
PUT /environments/{id}
Authorization: X-API-Key: {admin-key}
Content-Type: application/json

{
  "name": "Updated Development",
  "description": "Updated description",
  "is_active": true,
  "config": {
    "debug": false,
    "logging_level": "info"
  }
}
```

### Route Management

#### Get Environment Routes
```http
GET /environments/{id}/routes
Authorization: X-API-Key: {admin-key}
```

#### Create/Update Route
```http
POST /environments/{id}/routes
Authorization: X-API-Key: {admin-key}
Content-Type: application/json

{
  "path": "/api/v1/users",
  "method": "GET",
  "target_url": "http://localhost:4000/users",
  "auth_required": true,
  "rate_limit": 100,
  "timeout": 5000,
  "policies": []
}
```

### Environment Promotion

#### Promote Environment
```http
POST /environments/{sourceId}/promote/{targetId}
Authorization: X-API-Key: {admin-key}
Content-Type: application/json

{
  "includeRoutes": true,
  "replaceRoutes": false
}
```

#### Get Deployment History
```http
GET /environments/{id}/deployments
Authorization: X-API-Key: {admin-key}
```

### Analytics

#### Get Environment Analytics
```http
GET /environments/{id}/analytics?start_date=2024-01-01&end_date=2024-01-31
Authorization: X-API-Key: {admin-key}
```

### API Key Management

#### Get Environment API Keys
```http
GET /environments/{id}/api-keys
Authorization: X-API-Key: {admin-key}
```

#### Switch API Key Environment
```http
POST /api-keys/{keyId}/switch-environment
Authorization: X-API-Key: {admin-key}
Content-Type: application/json

{
  "environment_id": 2
}
```

## Usage Examples

### 1. Creating a New Environment

```javascript
// Create a new testing environment
const environment = await environmentService.createEnvironment({
  name: 'Testing',
  slug: 'testing',
  description: 'Environment for automated testing',
  config: {
    debug: true,
    logging_level: 'debug',
    rate_limit_multiplier: 0.5
  }
});
```

### 2. Adding Routes to Environment

```javascript
// Add a route to the testing environment
const route = await environmentService.upsertRoute({
  environment_id: environment.id,
  path: '/api/v1/test',
  method: 'GET',
  target_url: 'http://test-service:3000/test',
  auth_required: true,
  rate_limit: 50,
  timeout: 10000
});
```

### 3. Promoting from Development to Staging

```javascript
// Promote development configuration to staging
const deployment = await environmentService.promoteEnvironment(
  developmentId,
  stagingId,
  userId,
  {
    includeRoutes: true,
    replaceRoutes: false
  }
);
```

### 4. Getting Environment Analytics

```javascript
// Get analytics for the last 7 days
const analytics = await environmentService.getEnvironmentAnalytics(
  environmentId,
  {
    startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    endDate: new Date()
  }
);
```

## Admin Dashboard Usage

### Environment Switcher
The environment switcher in the header allows you to:
- View the current active environment
- Switch between available environments
- See environment status (development, staging, production)

### Environment Management Page
Access via the "Environments" menu item to:
- View all environments in a table
- Create new environments
- Edit existing environments
- Promote configurations between environments
- View deployment history
- Access environment-specific analytics

### Environment Promotion
The promotion dialog allows you to:
- Select source and target environments
- Choose whether to include routes
- Decide whether to replace existing routes
- Track promotion progress and status

## Best Practices

### 1. Environment Naming
- Use consistent naming conventions (development, staging, production)
- Use descriptive slugs that are URL-friendly
- Include environment purpose in descriptions

### 2. Route Management
- Keep routes organized by environment
- Use consistent path structures across environments
- Test routes in development before promoting

### 3. Promotion Workflow
- Always test in development first
- Promote to staging for integration testing
- Only promote to production after thorough testing
- Keep deployment history for audit trails

### 4. Configuration Management
- Use environment-specific configurations
- Keep sensitive data in environment variables
- Document configuration changes

### 5. Monitoring and Analytics
- Monitor each environment separately
- Set up alerts for production environment
- Compare metrics across environments
- Track deployment impact on performance

## Security Considerations

### 1. Environment Isolation
- API keys are scoped to specific environments
- Routes are isolated between environments
- Analytics data is separated by environment

### 2. Access Control
- Only admin users can manage environments
- Environment switching requires proper authentication
- Deployment actions are logged with user information

### 3. Data Protection
- Environment configurations may contain sensitive data
- Deployment snapshots are stored securely
- Access to production environment should be restricted

## Troubleshooting

### Common Issues

#### Environment Not Found
- Check environment slug spelling
- Verify environment is active
- Ensure proper authentication

#### Route Conflicts
- Check for duplicate paths in same environment
- Verify method combinations
- Review route priorities

#### Promotion Failures
- Check source environment has valid configuration
- Verify target environment exists and is active
- Review deployment logs for specific errors

#### Analytics Missing
- Verify environment has received traffic
- Check date range parameters
- Ensure analytics collection is enabled

### Debugging

#### Enable Debug Logging
```javascript
// Set environment config for debug logging
{
  "debug": true,
  "logging_level": "debug"
}
```

#### Check Deployment Status
```javascript
// Get deployment history to check status
const deployments = await environmentService.getDeploymentHistory(environmentId);
const lastDeployment = deployments[0];
console.log('Last deployment status:', lastDeployment.status);
```

## Migration Guide

### From Single Environment
If migrating from a single environment setup:

1. Run the migration script to create environment tables
2. Existing data will be assigned to the production environment
3. Create development and staging environments
4. Migrate routes and configurations as needed

### Database Migration
```sql
-- Run the migration script
\i sql/migrations/008_multi_environment_support.sql
```

## Performance Considerations

### Database Indexing
The system includes optimized indexes for:
- Environment lookups by slug
- Route queries by environment
- Analytics queries by environment and date
- Deployment history queries

### Caching
Consider implementing caching for:
- Environment configurations
- Route definitions
- Analytics aggregations

### Scaling
For high-traffic scenarios:
- Use read replicas for analytics queries
- Implement connection pooling
- Consider environment-specific databases

## Future Enhancements

### Planned Features
- Environment templates for quick setup
- Automated promotion pipelines
- Environment health checks
- Configuration drift detection
- Blue-green deployment support
- Environment cloning capabilities

### Integration Opportunities
- CI/CD pipeline integration
- Infrastructure as Code support
- Monitoring system integration
- Alerting system enhancement
-- Migration: OpenAPI Integration Support
-- Description: Add tables for OpenAPI specification storage and route management

-- Create table for storing OpenAPI specifications
CREATE TABLE IF NOT EXISTS openapi_specs (
    id SERIAL PRIMARY KEY,
    version VARCHAR(50) UNIQUE NOT NULL,
    specification JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create table for storing OpenAPI routes
CREATE TABLE IF NOT EXISTS openapi_routes (
    id SERIAL PRIMARY KEY,
    version VARCHAR(50) NOT NULL,
    method VARCHAR(10) NOT NULL,
    path VARCHAR(500) NOT NULL,
    operation_id VARCHAR(255),
    summary TEXT,
    tags JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(version, method, path)
);

-- Create table for OpenAPI validation logs
CREATE TABLE IF NOT EXISTS openapi_validation_logs (
    id SERIAL PRIMARY KEY,
    version VARCHAR(50) NOT NULL,
    method VARCHAR(10) NOT NULL,
    path VARCHAR(500) NOT NULL,
    validation_type VARCHAR(20) NOT NULL, -- 'request' or 'response'
    is_valid BOOLEAN NOT NULL,
    error_message TEXT,
    error_details JSONB,
    request_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_openapi_specs_version ON openapi_specs(version);
CREATE INDEX IF NOT EXISTS idx_openapi_routes_version ON openapi_routes(version);
CREATE INDEX IF NOT EXISTS idx_openapi_routes_method_path ON openapi_routes(method, path);
CREATE INDEX IF NOT EXISTS idx_openapi_validation_logs_version ON openapi_validation_logs(version);
CREATE INDEX IF NOT EXISTS idx_openapi_validation_logs_created_at ON openapi_validation_logs(created_at);

-- Add comments for documentation
COMMENT ON TABLE openapi_specs IS 'Stores OpenAPI specifications by version';
COMMENT ON TABLE openapi_routes IS 'Stores generated routes from OpenAPI specifications';
COMMENT ON TABLE openapi_validation_logs IS 'Logs OpenAPI request/response validation results';

COMMENT ON COLUMN openapi_specs.version IS 'API version identifier (e.g., v1, v2)';
COMMENT ON COLUMN openapi_specs.specification IS 'Complete OpenAPI specification in JSON format';

COMMENT ON COLUMN openapi_routes.version IS 'API version this route belongs to';
COMMENT ON COLUMN openapi_routes.method IS 'HTTP method (GET, POST, PUT, DELETE, etc.)';
COMMENT ON COLUMN openapi_routes.path IS 'Route path pattern';
COMMENT ON COLUMN openapi_routes.operation_id IS 'OpenAPI operation identifier';
COMMENT ON COLUMN openapi_routes.summary IS 'Route summary from OpenAPI spec';
COMMENT ON COLUMN openapi_routes.tags IS 'Route tags from OpenAPI spec';

COMMENT ON COLUMN openapi_validation_logs.validation_type IS 'Type of validation: request or response';
COMMENT ON COLUMN openapi_validation_logs.is_valid IS 'Whether validation passed';
COMMENT ON COLUMN openapi_validation_logs.error_message IS 'Validation error message if failed';
COMMENT ON COLUMN openapi_validation_logs.error_details IS 'Detailed validation errors in JSON format';
COMMENT ON COLUMN openapi_validation_logs.request_id IS 'Unique request identifier for tracing';
-- Migration: Multi-Environment Support System
-- This migration adds support for multiple environments (dev, staging, production)

-- Create environments table
CREATE TABLE IF NOT EXISTS environments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(50) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(slug)
);

-- Add environment_id to existing tables for isolation
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS environment_id INTEGER REFERENCES environments(id) DEFAULT 1;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS environment_id INTEGER REFERENCES environments(id) DEFAULT 1;
ALTER TABLE request_logs ADD COLUMN IF NOT EXISTS environment_id INTEGER REFERENCES environments(id) DEFAULT 1;
ALTER TABLE webhooks ADD COLUMN IF NOT EXISTS environment_id INTEGER REFERENCES environments(id) DEFAULT 1;
ALTER TABLE usage_billing ADD COLUMN IF NOT EXISTS environment_id INTEGER REFERENCES environments(id) DEFAULT 1;

-- Create routes table for environment-specific routing
CREATE TABLE IF NOT EXISTS routes (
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

-- Create environment deployments table for tracking promotions
CREATE TABLE IF NOT EXISTS environment_deployments (
    id SERIAL PRIMARY KEY,
    source_environment_id INTEGER REFERENCES environments(id) NOT NULL,
    target_environment_id INTEGER REFERENCES environments(id) NOT NULL,
    deployment_type VARCHAR(50) NOT NULL, -- 'promotion', 'rollback', 'sync'
    config_snapshot JSONB NOT NULL,
    routes_snapshot JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'in_progress', 'completed', 'failed'
    deployed_by INTEGER REFERENCES users(id),
    deployed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create environment-specific analytics aggregations
CREATE TABLE IF NOT EXISTS environment_analytics (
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

-- Insert default environments
INSERT INTO environments (name, slug, description, config) VALUES
('Development', 'development', 'Development environment for testing', '{"debug": true, "logging_level": "debug"}'),
('Staging', 'staging', 'Staging environment for pre-production testing', '{"debug": false, "logging_level": "info"}'),
('Production', 'production', 'Production environment', '{"debug": false, "logging_level": "warn"}')
ON CONFLICT (slug) DO NOTHING;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_tenants_environment ON tenants(environment_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_environment ON api_keys(environment_id);
CREATE INDEX IF NOT EXISTS idx_request_logs_environment ON request_logs(environment_id);
CREATE INDEX IF NOT EXISTS idx_routes_environment ON routes(environment_id);
CREATE INDEX IF NOT EXISTS idx_routes_tenant ON routes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_environment_deployments_source ON environment_deployments(source_environment_id);
CREATE INDEX IF NOT EXISTS idx_environment_deployments_target ON environment_deployments(target_environment_id);
CREATE INDEX IF NOT EXISTS idx_environment_analytics_env_date ON environment_analytics(environment_id, date);
CREATE INDEX IF NOT EXISTS idx_environment_analytics_tenant ON environment_analytics(tenant_id);

-- Update existing data to use default environment (production)
UPDATE tenants SET environment_id = 3 WHERE environment_id IS NULL;
UPDATE api_keys SET environment_id = 3 WHERE environment_id IS NULL;
UPDATE request_logs SET environment_id = 3 WHERE environment_id IS NULL;
UPDATE webhooks SET environment_id = 3 WHERE environment_id IS NULL;
UPDATE usage_billing SET environment_id = 3 WHERE environment_id IS NULL;
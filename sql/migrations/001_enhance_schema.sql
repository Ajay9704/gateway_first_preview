-- Migration 001: Enhance database schema for professional API gateway interface
-- This migration extends the existing schema with new tables and enhancements

-- Enhance existing tenants table
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_email VARCHAR(255);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS subscription_id VARCHAR(255);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255);

-- Enhance existing users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255);

-- Enhance existing api_keys table
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS tenant_id INTEGER REFERENCES tenants(id);
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS ip_whitelist JSONB DEFAULT '[]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS environment VARCHAR(50) DEFAULT 'production';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS scopes JSONB DEFAULT '[]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_limit INTEGER;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_period VARCHAR(20) DEFAULT 'monthly';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_reset_at TIMESTAMP;

-- Update api_keys to include tenant_id from users table where missing
UPDATE api_keys 
SET tenant_id = u.tenant_id 
FROM users u 
WHERE api_keys.user_id = u.id AND api_keys.tenant_id IS NULL;

-- Enhance existing request_logs table
ALTER TABLE request_logs ADD COLUMN IF NOT EXISTS request_id VARCHAR(255);
ALTER TABLE request_logs ADD COLUMN IF NOT EXISTS error_message TEXT;
ALTER TABLE request_logs ADD COLUMN IF NOT EXISTS upstream_url VARCHAR(500);
ALTER TABLE request_logs ADD COLUMN IF NOT EXISTS cache_hit BOOLEAN DEFAULT false;

-- Create new routes table for dynamic route configuration
CREATE TABLE IF NOT EXISTS routes (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    path VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    target_url VARCHAR(500) NOT NULL,
    auth_required BOOLEAN DEFAULT true,
    rate_limit INTEGER,
    timeout INTEGER DEFAULT 30000,
    policies JSONB DEFAULT '[]',
    openapi_spec JSONB,
    environment VARCHAR(50) DEFAULT 'production',
    is_active BOOLEAN DEFAULT true,
    version VARCHAR(20) DEFAULT '1.0.0',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create environments table for multi-environment support
CREATE TABLE IF NOT EXISTS environments (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description TEXT,
    base_url VARCHAR(500),
    settings JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, slug)
);

-- Create policies table for custom policies and extensibility
CREATE TABLE IF NOT EXISTS policies (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    code TEXT NOT NULL,
    language VARCHAR(50) DEFAULT 'javascript',
    version VARCHAR(20) DEFAULT '1.0.0',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create subscriptions table for monetization
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    plan_id VARCHAR(255) NOT NULL,
    stripe_subscription_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) DEFAULT 'active',
    current_period_start TIMESTAMP,
    current_period_end TIMESTAMP,
    trial_end TIMESTAMP,
    cancel_at_period_end BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create billing_plans table
CREATE TABLE IF NOT EXISTS billing_plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    price_cents INTEGER NOT NULL,
    billing_interval VARCHAR(20) DEFAULT 'monthly',
    request_limit INTEGER,
    features JSONB DEFAULT '[]',
    stripe_price_id VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Enhance usage_billing table
ALTER TABLE usage_billing ADD COLUMN IF NOT EXISTS api_key_id INTEGER REFERENCES api_keys(id);
ALTER TABLE usage_billing ADD COLUMN IF NOT EXISTS overage_requests INTEGER DEFAULT 0;
ALTER TABLE usage_billing ADD COLUMN IF NOT EXISTS cost_cents INTEGER DEFAULT 0;
ALTER TABLE usage_billing ADD COLUMN IF NOT EXISTS stripe_invoice_id VARCHAR(255);

-- Create webhook_deliveries table for webhook tracking
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id SERIAL PRIMARY KEY,
    webhook_id INTEGER REFERENCES webhooks(id) NOT NULL,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    response_status INTEGER,
    response_body TEXT,
    attempt_count INTEGER DEFAULT 1,
    delivered_at TIMESTAMP,
    next_retry_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create audit_logs table for security and compliance
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id),
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(255) NOT NULL,
    resource_type VARCHAR(100),
    resource_id VARCHAR(255),
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create sessions table for user session management
CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) NOT NULL,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create metrics_aggregates table for analytics performance
CREATE TABLE IF NOT EXISTS metrics_aggregates (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    api_key_id INTEGER REFERENCES api_keys(id),
    date DATE NOT NULL,
    hour INTEGER, -- 0-23 for hourly aggregates, NULL for daily
    total_requests INTEGER DEFAULT 0,
    successful_requests INTEGER DEFAULT 0,
    error_requests INTEGER DEFAULT 0,
    avg_response_time DECIMAL(10,2),
    total_bytes_in BIGINT DEFAULT 0,
    total_bytes_out BIGINT DEFAULT 0,
    unique_ips INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, api_key_id, date, hour)
);

-- Create openapi_specs table for OpenAPI integration
CREATE TABLE IF NOT EXISTS openapi_specs (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    name VARCHAR(255) NOT NULL,
    version VARCHAR(50) NOT NULL,
    spec JSONB NOT NULL,
    environment VARCHAR(50) DEFAULT 'production',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Add performance indexes
CREATE INDEX IF NOT EXISTS idx_tenants_slug ON tenants(slug);
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant_id ON api_keys(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_environment ON api_keys(environment);
CREATE INDEX IF NOT EXISTS idx_api_keys_expires_at ON api_keys(expires_at);
CREATE INDEX IF NOT EXISTS idx_request_logs_request_id ON request_logs(request_id);
CREATE INDEX IF NOT EXISTS idx_request_logs_status_code ON request_logs(status_code);
CREATE INDEX IF NOT EXISTS idx_request_logs_date ON request_logs(DATE(created_at));
CREATE INDEX IF NOT EXISTS idx_routes_tenant_id ON routes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_routes_path_method ON routes(path, method);
CREATE INDEX IF NOT EXISTS idx_routes_environment ON routes(environment);
CREATE INDEX IF NOT EXISTS idx_environments_tenant_slug ON environments(tenant_id, slug);
CREATE INDEX IF NOT EXISTS idx_policies_tenant_id ON policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_id ON subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_id ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_usage_billing_period ON usage_billing(tenant_id, period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook_id ON webhook_deliveries(webhook_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_next_retry ON webhook_deliveries(next_retry_at) WHERE next_retry_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_id ON audit_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_metrics_aggregates_tenant_date ON metrics_aggregates(tenant_id, date);
CREATE INDEX IF NOT EXISTS idx_metrics_aggregates_api_key_date ON metrics_aggregates(api_key_id, date);
CREATE INDEX IF NOT EXISTS idx_openapi_specs_tenant_id ON openapi_specs(tenant_id);

-- Insert default environments
INSERT INTO environments (tenant_id, name, slug, description) 
SELECT id, 'Production', 'production', 'Production environment' FROM tenants
ON CONFLICT (tenant_id, slug) DO NOTHING;

INSERT INTO environments (tenant_id, name, slug, description) 
SELECT id, 'Staging', 'staging', 'Staging environment' FROM tenants
ON CONFLICT (tenant_id, slug) DO NOTHING;

INSERT INTO environments (tenant_id, name, slug, description) 
SELECT id, 'Development', 'development', 'Development environment' FROM tenants
ON CONFLICT (tenant_id, slug) DO NOTHING;

-- Insert default billing plans
INSERT INTO billing_plans (name, slug, description, price_cents, request_limit, features) VALUES
('Free', 'free', 'Free tier with basic features', 0, 1000, '["basic_analytics", "api_keys"]'),
('Pro', 'pro', 'Professional tier with advanced features', 2900, 10000, '["advanced_analytics", "custom_domains", "webhooks", "priority_support"]'),
('Enterprise', 'enterprise', 'Enterprise tier with all features', 9900, 100000, '["all_features", "dedicated_support", "sla", "custom_integrations"]')
ON CONFLICT (slug) DO NOTHING;

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add updated_at triggers to relevant tables
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_routes_updated_at BEFORE UPDATE ON routes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_policies_updated_at BEFORE UPDATE ON policies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_openapi_specs_updated_at BEFORE UPDATE ON openapi_specs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
-- Migration 004: Advanced Rate Limiting and Quota System
-- This migration adds tables and enhancements for advanced rate limiting, quotas, and analytics

-- Create rate_limit_policies table for configurable rate limiting rules
CREATE TABLE IF NOT EXISTS rate_limit_policies (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    policy_type VARCHAR(50) NOT NULL DEFAULT 'sliding_window', -- 'fixed_window', 'sliding_window', 'token_bucket'
    window_size INTEGER NOT NULL DEFAULT 60, -- seconds
    max_requests INTEGER NOT NULL,
    burst_limit INTEGER, -- for token bucket
    scope VARCHAR(50) NOT NULL DEFAULT 'api_key', -- 'api_key', 'ip', 'tenant', 'endpoint'
    conditions JSONB DEFAULT '{}', -- conditions for applying this policy
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create quota_policies table for usage quotas
CREATE TABLE IF NOT EXISTS quota_policies (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    quota_type VARCHAR(50) NOT NULL DEFAULT 'requests', -- 'requests', 'bandwidth', 'compute_time'
    period_type VARCHAR(50) NOT NULL DEFAULT 'monthly', -- 'hourly', 'daily', 'weekly', 'monthly'
    quota_limit BIGINT NOT NULL,
    soft_limit_percentage INTEGER DEFAULT 80, -- warn at 80%
    scope VARCHAR(50) NOT NULL DEFAULT 'tenant', -- 'tenant', 'api_key', 'user'
    reset_day INTEGER, -- for monthly quotas (1-31)
    reset_hour INTEGER DEFAULT 0, -- for daily quotas (0-23)
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create quota_usage table to track current usage
CREATE TABLE IF NOT EXISTS quota_usage (
    id SERIAL PRIMARY KEY,
    quota_policy_id INTEGER REFERENCES quota_policies(id) ON DELETE CASCADE,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    api_key_id INTEGER REFERENCES api_keys(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    current_usage BIGINT DEFAULT 0,
    quota_limit BIGINT NOT NULL,
    last_reset_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(quota_policy_id, tenant_id, api_key_id, user_id, period_start)
);

-- Create rate_limit_events table for analytics and monitoring
CREATE TABLE IF NOT EXISTS rate_limit_events (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    api_key_id INTEGER REFERENCES api_keys(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'limit_exceeded', 'quota_exceeded', 'policy_applied'
    endpoint VARCHAR(500),
    method VARCHAR(10),
    ip_address INET,
    user_agent TEXT,
    policy_name VARCHAR(255),
    limit_value INTEGER,
    current_usage INTEGER,
    exceeded_by INTEGER,
    window_size INTEGER,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create endpoint_rate_limits table for per-endpoint rate limiting
CREATE TABLE IF NOT EXISTS endpoint_rate_limits (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
    endpoint_pattern VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    rate_limit INTEGER NOT NULL,
    window_size INTEGER DEFAULT 60,
    policy_type VARCHAR(50) DEFAULT 'sliding_window',
    conditions JSONB DEFAULT '{}', -- role-based conditions, etc.
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id),
    UNIQUE(tenant_id, endpoint_pattern, method)
);

-- Create api_key_rate_overrides table for per-key rate limit overrides
CREATE TABLE IF NOT EXISTS api_key_rate_overrides (
    id SERIAL PRIMARY KEY,
    api_key_id INTEGER REFERENCES api_keys(id) ON DELETE CASCADE,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    endpoint_pattern VARCHAR(500),
    method VARCHAR(10),
    rate_limit INTEGER NOT NULL,
    window_size INTEGER DEFAULT 60,
    policy_type VARCHAR(50) DEFAULT 'sliding_window',
    valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP,
    reason TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create rate_limit_analytics table for aggregated analytics
CREATE TABLE IF NOT EXISTS rate_limit_analytics (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    api_key_id INTEGER REFERENCES api_keys(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hour INTEGER, -- 0-23 for hourly aggregation
    endpoint VARCHAR(500),
    method VARCHAR(10),
    total_requests INTEGER DEFAULT 0,
    rate_limited_requests INTEGER DEFAULT 0,
    quota_exceeded_requests INTEGER DEFAULT 0,
    avg_response_time INTEGER,
    unique_ips INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, api_key_id, date, hour, endpoint, method)
);

-- Add enhanced rate limiting columns to existing tables
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS rate_limit_per_minute INTEGER DEFAULT 1000;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS daily_quota BIGINT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS monthly_quota BIGINT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS quota_reset_day INTEGER DEFAULT 1;

ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_limit BIGINT;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_period VARCHAR(50) DEFAULT 'monthly';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS quota_reset_at TIMESTAMP;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS burst_limit INTEGER;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS rate_limit_policy VARCHAR(50) DEFAULT 'sliding_window';

ALTER TABLE routes ADD COLUMN IF NOT EXISTS rate_limit INTEGER;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS rate_limit_policy VARCHAR(50) DEFAULT 'sliding_window';
ALTER TABLE routes ADD COLUMN IF NOT EXISTS burst_limit INTEGER;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_rate_limit_policies_tenant_id ON rate_limit_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rate_limit_policies_scope ON rate_limit_policies(scope);
CREATE INDEX IF NOT EXISTS idx_rate_limit_policies_active ON rate_limit_policies(is_active);

CREATE INDEX IF NOT EXISTS idx_quota_policies_tenant_id ON quota_policies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quota_policies_scope ON quota_policies(scope);
CREATE INDEX IF NOT EXISTS idx_quota_policies_period ON quota_policies(period_type);

CREATE INDEX IF NOT EXISTS idx_quota_usage_tenant_id ON quota_usage(tenant_id);
CREATE INDEX IF NOT EXISTS idx_quota_usage_api_key_id ON quota_usage(api_key_id);
CREATE INDEX IF NOT EXISTS idx_quota_usage_period ON quota_usage(period_start, period_end);

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_tenant_id ON rate_limit_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rate_limit_events_api_key_id ON rate_limit_events(api_key_id);
CREATE INDEX IF NOT EXISTS idx_rate_limit_events_created_at ON rate_limit_events(created_at);
CREATE INDEX IF NOT EXISTS idx_rate_limit_events_event_type ON rate_limit_events(event_type);

CREATE INDEX IF NOT EXISTS idx_endpoint_rate_limits_tenant_id ON endpoint_rate_limits(tenant_id);
CREATE INDEX IF NOT EXISTS idx_endpoint_rate_limits_endpoint ON endpoint_rate_limits(endpoint_pattern, method);
CREATE INDEX IF NOT EXISTS idx_endpoint_rate_limits_active ON endpoint_rate_limits(is_active);

CREATE INDEX IF NOT EXISTS idx_api_key_rate_overrides_api_key_id ON api_key_rate_overrides(api_key_id);
CREATE INDEX IF NOT EXISTS idx_api_key_rate_overrides_valid ON api_key_rate_overrides(valid_from, valid_until);
CREATE INDEX IF NOT EXISTS idx_api_key_rate_overrides_active ON api_key_rate_overrides(is_active);

CREATE INDEX IF NOT EXISTS idx_rate_limit_analytics_tenant_id ON rate_limit_analytics(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rate_limit_analytics_date ON rate_limit_analytics(date);
CREATE INDEX IF NOT EXISTS idx_rate_limit_analytics_endpoint ON rate_limit_analytics(endpoint, method);

-- Add updated_at triggers for new tables
CREATE TRIGGER update_rate_limit_policies_updated_at 
    BEFORE UPDATE ON rate_limit_policies 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quota_policies_updated_at 
    BEFORE UPDATE ON quota_policies 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_quota_usage_updated_at 
    BEFORE UPDATE ON quota_usage 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_endpoint_rate_limits_updated_at 
    BEFORE UPDATE ON endpoint_rate_limits 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rate_limit_analytics_updated_at 
    BEFORE UPDATE ON rate_limit_analytics 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default rate limit policies
INSERT INTO rate_limit_policies (tenant_id, name, description, policy_type, window_size, max_requests, scope, conditions) 
SELECT 
    t.id,
    'Default API Key Rate Limit',
    'Default sliding window rate limit for API keys',
    'sliding_window',
    60,
    1000,
    'api_key',
    '{}'::jsonb
FROM tenants t
WHERE NOT EXISTS (
    SELECT 1 FROM rate_limit_policies rlp 
    WHERE rlp.tenant_id = t.id AND rlp.name = 'Default API Key Rate Limit'
);

INSERT INTO rate_limit_policies (tenant_id, name, description, policy_type, window_size, max_requests, scope, conditions)
SELECT 
    t.id,
    'Default IP Rate Limit',
    'Default rate limit for IP addresses',
    'sliding_window',
    60,
    100,
    'ip',
    '{}'::jsonb
FROM tenants t
WHERE NOT EXISTS (
    SELECT 1 FROM rate_limit_policies rlp 
    WHERE rlp.tenant_id = t.id AND rlp.name = 'Default IP Rate Limit'
);

-- Insert default quota policies based on tenant plans
INSERT INTO quota_policies (tenant_id, name, description, quota_type, period_type, quota_limit, scope)
SELECT 
    t.id,
    CASE t.plan
        WHEN 'free' THEN 'Free Plan Monthly Quota'
        WHEN 'pro' THEN 'Pro Plan Monthly Quota'
        WHEN 'enterprise' THEN 'Enterprise Plan Monthly Quota'
        ELSE 'Default Monthly Quota'
    END,
    'Monthly request quota based on tenant plan',
    'requests',
    'monthly',
    CASE t.plan
        WHEN 'free' THEN 10000
        WHEN 'pro' THEN 100000
        WHEN 'enterprise' THEN 1000000
        ELSE 10000
    END,
    'tenant'
FROM tenants t
WHERE NOT EXISTS (
    SELECT 1 FROM quota_policies qp 
    WHERE qp.tenant_id = t.id AND qp.period_type = 'monthly' AND qp.scope = 'tenant'
);

-- Create a view for current quota usage
CREATE OR REPLACE VIEW current_quota_usage AS
SELECT 
    qu.tenant_id,
    qu.api_key_id,
    qu.user_id,
    qp.name as quota_name,
    qp.quota_type,
    qp.period_type,
    qu.current_usage,
    qu.quota_limit,
    ROUND((qu.current_usage::DECIMAL / qu.quota_limit::DECIMAL) * 100, 2) as usage_percentage,
    qu.period_start,
    qu.period_end,
    qu.last_reset_at,
    CASE 
        WHEN qu.current_usage >= qu.quota_limit THEN 'exceeded'
        WHEN qu.current_usage >= (qu.quota_limit * qp.soft_limit_percentage / 100) THEN 'warning'
        ELSE 'normal'
    END as status
FROM quota_usage qu
JOIN quota_policies qp ON qu.quota_policy_id = qp.id
WHERE qp.is_active = true
  AND qu.period_end > NOW();

-- Create a view for rate limit analytics summary
CREATE OR REPLACE VIEW rate_limit_analytics_summary AS
SELECT 
    rla.tenant_id,
    t.name as tenant_name,
    rla.date,
    SUM(rla.total_requests) as total_requests,
    SUM(rla.rate_limited_requests) as rate_limited_requests,
    SUM(rla.quota_exceeded_requests) as quota_exceeded_requests,
    ROUND(
        CASE 
            WHEN SUM(rla.total_requests) > 0 
            THEN (SUM(rla.rate_limited_requests)::DECIMAL / SUM(rla.total_requests)::DECIMAL) * 100
            ELSE 0
        END, 2
    ) as rate_limit_percentage,
    AVG(rla.avg_response_time) as avg_response_time,
    SUM(rla.unique_ips) as total_unique_ips
FROM rate_limit_analytics rla
JOIN tenants t ON rla.tenant_id = t.id
GROUP BY rla.tenant_id, t.name, rla.date
ORDER BY rla.date DESC;

-- Simple function to increment quota usage
CREATE OR REPLACE FUNCTION increment_quota_usage(
    p_tenant_id INTEGER,
    p_api_key_id INTEGER DEFAULT NULL,
    p_user_id INTEGER DEFAULT NULL,
    p_increment BIGINT DEFAULT 1
)
RETURNS VOID AS $$
BEGIN
    -- This is a simplified version for now
    -- Full implementation will be added later
    NULL;
END;
$$ LANGUAGE plpgsql;
-- Migration 002: Additional database enhancements for professional API gateway
-- This migration adds additional tables and optimizations

-- Create rate_limit_buckets table for advanced rate limiting
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    id SERIAL PRIMARY KEY,
    identifier VARCHAR(255) NOT NULL, -- API key, IP, or custom identifier
    bucket_type VARCHAR(50) NOT NULL, -- 'api_key', 'ip', 'tenant', 'custom'
    window_start TIMESTAMP NOT NULL,
    window_size INTEGER NOT NULL, -- in seconds
    current_count INTEGER DEFAULT 0,
    max_count INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(identifier, bucket_type, window_start, window_size)
);

-- Create api_key_usage_stats table for detailed usage tracking
CREATE TABLE IF NOT EXISTS api_key_usage_stats (
    id SERIAL PRIMARY KEY,
    api_key_id INTEGER REFERENCES api_keys(id) NOT NULL,
    date DATE NOT NULL,
    hour INTEGER, -- 0-23 for hourly stats, NULL for daily
    endpoint VARCHAR(500),
    method VARCHAR(10),
    status_code INTEGER,
    request_count INTEGER DEFAULT 0,
    total_response_time INTEGER DEFAULT 0, -- sum of response times
    min_response_time INTEGER,
    max_response_time INTEGER,
    error_count INTEGER DEFAULT 0,
    bytes_in BIGINT DEFAULT 0,
    bytes_out BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(api_key_id, date, hour, endpoint, method, status_code)
);

-- Create tenant_usage_quotas table for quota management
CREATE TABLE IF NOT EXISTS tenant_usage_quotas (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    quota_type VARCHAR(50) NOT NULL, -- 'requests', 'bandwidth', 'storage'
    period_type VARCHAR(20) NOT NULL, -- 'hourly', 'daily', 'monthly'
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    quota_limit BIGINT NOT NULL,
    quota_used BIGINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, quota_type, period_type, period_start)
);

-- Create policy_executions table for policy performance tracking
CREATE TABLE IF NOT EXISTS policy_executions (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER REFERENCES policies(id) NOT NULL,
    request_id VARCHAR(255),
    execution_time INTEGER NOT NULL, -- in microseconds
    success BOOLEAN DEFAULT true,
    error_message TEXT,
    input_data JSONB,
    output_data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create developer_portal_users table for developer self-service
CREATE TABLE IF NOT EXISTS developer_portal_users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    company VARCHAR(255),
    password_hash VARCHAR(255) NOT NULL,
    email_verified BOOLEAN DEFAULT false,
    verification_token VARCHAR(255),
    reset_token VARCHAR(255),
    reset_token_expires TIMESTAMP,
    last_login_at TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create developer_subscriptions table for API subscriptions
CREATE TABLE IF NOT EXISTS developer_subscriptions (
    id SERIAL PRIMARY KEY,
    developer_id INTEGER REFERENCES developer_portal_users(id) NOT NULL,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    plan_slug VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'active', -- 'active', 'suspended', 'cancelled'
    api_key_id INTEGER REFERENCES api_keys(id),
    subscription_data JSONB DEFAULT '{}',
    starts_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ends_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create api_documentation table for OpenAPI docs
CREATE TABLE IF NOT EXISTS api_documentation (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    version VARCHAR(50) NOT NULL,
    openapi_spec JSONB NOT NULL,
    is_public BOOLEAN DEFAULT false,
    environment VARCHAR(50) DEFAULT 'production',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create alert_rules table for monitoring alerts
CREATE TABLE IF NOT EXISTS alert_rules (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    metric_name VARCHAR(100) NOT NULL, -- 'response_time', 'error_rate', 'request_count'
    condition VARCHAR(20) NOT NULL, -- 'gt', 'lt', 'eq', 'gte', 'lte'
    threshold DECIMAL(10,2) NOT NULL,
    window_minutes INTEGER DEFAULT 5,
    severity VARCHAR(20) DEFAULT 'warning', -- 'info', 'warning', 'critical'
    notification_channels JSONB DEFAULT '[]', -- email, webhook, slack
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES users(id)
);

-- Create alert_incidents table for alert tracking
CREATE TABLE IF NOT EXISTS alert_incidents (
    id SERIAL PRIMARY KEY,
    alert_rule_id INTEGER REFERENCES alert_rules(id) NOT NULL,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'acknowledged', 'resolved'
    triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    trigger_value DECIMAL(10,2) NOT NULL,
    message TEXT,
    metadata JSONB DEFAULT '{}',
    acknowledged_by INTEGER REFERENCES users(id),
    acknowledged_at TIMESTAMP
);

-- Create cache_entries table for response caching
CREATE TABLE IF NOT EXISTS cache_entries (
    id SERIAL PRIMARY KEY,
    cache_key VARCHAR(255) UNIQUE NOT NULL,
    tenant_id INTEGER REFERENCES tenants(id),
    endpoint VARCHAR(500) NOT NULL,
    method VARCHAR(10) NOT NULL,
    response_data JSONB NOT NULL,
    response_headers JSONB DEFAULT '{}',
    status_code INTEGER NOT NULL,
    ttl_seconds INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL
);

-- Add additional indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_identifier ON rate_limit_buckets(identifier, bucket_type);
CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_window ON rate_limit_buckets(window_start, window_size);
CREATE INDEX IF NOT EXISTS idx_api_key_usage_stats_key_date ON api_key_usage_stats(api_key_id, date);
CREATE INDEX IF NOT EXISTS idx_api_key_usage_stats_endpoint ON api_key_usage_stats(endpoint, method);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_quotas_tenant ON tenant_usage_quotas(tenant_id, period_type);
CREATE INDEX IF NOT EXISTS idx_tenant_usage_quotas_period ON tenant_usage_quotas(period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_policy_executions_policy ON policy_executions(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_executions_request ON policy_executions(request_id);
CREATE INDEX IF NOT EXISTS idx_policy_executions_created_at ON policy_executions(created_at);
CREATE INDEX IF NOT EXISTS idx_developer_portal_users_email ON developer_portal_users(email);
CREATE INDEX IF NOT EXISTS idx_developer_subscriptions_developer ON developer_subscriptions(developer_id);
CREATE INDEX IF NOT EXISTS idx_developer_subscriptions_tenant ON developer_subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_documentation_tenant ON api_documentation(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_documentation_public ON api_documentation(is_public) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_alert_rules_tenant ON alert_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alert_rules_active ON alert_rules(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_alert_incidents_rule ON alert_incidents(alert_rule_id);
CREATE INDEX IF NOT EXISTS idx_alert_incidents_status ON alert_incidents(status);
CREATE INDEX IF NOT EXISTS idx_alert_incidents_triggered_at ON alert_incidents(triggered_at);
CREATE INDEX IF NOT EXISTS idx_cache_entries_key ON cache_entries(cache_key);
CREATE INDEX IF NOT EXISTS idx_cache_entries_expires_at ON cache_entries(expires_at);
CREATE INDEX IF NOT EXISTS idx_cache_entries_tenant_endpoint ON cache_entries(tenant_id, endpoint, method);

-- Add updated_at triggers for new tables
CREATE TRIGGER update_rate_limit_buckets_updated_at BEFORE UPDATE ON rate_limit_buckets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tenant_usage_quotas_updated_at BEFORE UPDATE ON tenant_usage_quotas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_developer_portal_users_updated_at BEFORE UPDATE ON developer_portal_users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_developer_subscriptions_updated_at BEFORE UPDATE ON developer_subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_api_documentation_updated_at BEFORE UPDATE ON api_documentation FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_alert_rules_updated_at BEFORE UPDATE ON alert_rules FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create views for common queries
CREATE OR REPLACE VIEW api_key_usage_summary AS
SELECT 
    ak.id,
    ak.name,
    ak.tenant_id,
    t.name as tenant_name,
    u.name as user_name,
    u.email as user_email,
    ak.environment,
    ak.is_active,
    ak.created_at,
    ak.last_used_at,
    COALESCE(SUM(aus.request_count), 0) as total_requests,
    COALESCE(AVG(aus.total_response_time::float / NULLIF(aus.request_count, 0)), 0) as avg_response_time,
    COALESCE(SUM(aus.error_count), 0) as total_errors,
    COALESCE(SUM(aus.bytes_in), 0) as total_bytes_in,
    COALESCE(SUM(aus.bytes_out), 0) as total_bytes_out
FROM api_keys ak
LEFT JOIN users u ON ak.user_id = u.id
LEFT JOIN tenants t ON ak.tenant_id = t.id
LEFT JOIN api_key_usage_stats aus ON ak.id = aus.api_key_id 
    AND aus.date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY ak.id, ak.name, ak.tenant_id, t.name, u.name, u.email, ak.environment, ak.is_active, ak.created_at, ak.last_used_at;

CREATE OR REPLACE VIEW tenant_analytics_summary AS
SELECT 
    t.id,
    t.name,
    t.slug,
    t.plan,
    COUNT(DISTINCT u.id) as total_users,
    COUNT(DISTINCT ak.id) as total_api_keys,
    COUNT(DISTINCT ak.id) FILTER (WHERE ak.is_active = true) as active_api_keys,
    COALESCE(SUM(aus.request_count), 0) as total_requests_30d,
    COALESCE(AVG(aus.total_response_time::float / NULLIF(aus.request_count, 0)), 0) as avg_response_time_30d,
    COALESCE(SUM(aus.error_count), 0) as total_errors_30d,
    CASE 
        WHEN SUM(aus.request_count) > 0 
        THEN (SUM(aus.error_count)::float / SUM(aus.request_count) * 100)
        ELSE 0 
    END as error_rate_30d
FROM tenants t
LEFT JOIN users u ON t.id = u.tenant_id AND u.is_active = true
LEFT JOIN api_keys ak ON t.id = ak.tenant_id
LEFT JOIN api_key_usage_stats aus ON ak.id = aus.api_key_id 
    AND aus.date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY t.id, t.name, t.slug, t.plan;

-- Insert sample alert rules for common monitoring scenarios
INSERT INTO alert_rules (tenant_id, name, description, metric_name, condition, threshold, window_minutes, severity, notification_channels, created_by)
SELECT 
    t.id,
    'High Error Rate',
    'Alert when error rate exceeds 5% over 5 minutes',
    'error_rate',
    'gt',
    5.0,
    5,
    'warning',
    '["email"]',
    u.id
FROM tenants t
LEFT JOIN users u ON t.id = u.tenant_id AND u.role = 'admin'
WHERE u.id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO alert_rules (tenant_id, name, description, metric_name, condition, threshold, window_minutes, severity, notification_channels, created_by)
SELECT 
    t.id,
    'High Response Time',
    'Alert when average response time exceeds 2000ms over 10 minutes',
    'response_time',
    'gt',
    2000.0,
    10,
    'warning',
    '["email"]',
    u.id
FROM tenants t
LEFT JOIN users u ON t.id = u.tenant_id AND u.role = 'admin'
WHERE u.id IS NOT NULL
ON CONFLICT DO NOTHING;

INSERT INTO alert_rules (tenant_id, name, description, metric_name, condition, threshold, window_minutes, severity, notification_channels, created_by)
SELECT 
    t.id,
    'Request Volume Spike',
    'Alert when request count exceeds 1000 requests per minute',
    'request_count',
    'gt',
    1000.0,
    1,
    'info',
    '["email"]',
    u.id
FROM tenants t
LEFT JOIN users u ON t.id = u.tenant_id AND u.role = 'admin'
WHERE u.id IS NOT NULL
ON CONFLICT DO NOTHING;
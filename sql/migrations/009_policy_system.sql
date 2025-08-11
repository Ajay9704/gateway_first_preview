-- Migration: Policy System
-- Description: Add tables for custom policy and plugin system

-- Policies table for storing policy metadata
CREATE TABLE IF NOT EXISTS policies (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    code TEXT NOT NULL,
    config JSONB DEFAULT '{}',
    version VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'draft')),
    marketplace_id VARCHAR(255), -- Reference to marketplace policy if installed from marketplace
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Policy versions table for version history
CREATE TABLE IF NOT EXISTS policy_versions (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    version VARCHAR(50) NOT NULL,
    code TEXT NOT NULL,
    config JSONB DEFAULT '{}',
    change_log TEXT,
    created_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(policy_id, version)
);

-- Policy executions table for tracking execution stats and logs
CREATE TABLE IF NOT EXISTS policy_executions (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    version VARCHAR(50),
    execution_time INTEGER NOT NULL, -- in milliseconds
    success BOOLEAN NOT NULL,
    error_message TEXT,
    request_id VARCHAR(255),
    endpoint VARCHAR(500),
    method VARCHAR(10),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Policy deployments table for tracking deployments across environments
CREATE TABLE IF NOT EXISTS policy_deployments (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    version VARCHAR(50) NOT NULL,
    environment VARCHAR(50) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'deployed', 'failed', 'rolled_back')),
    deployed_by VARCHAR(255),
    deployed_at TIMESTAMP,
    rollback_reason TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Policy dependencies table for tracking policy relationships
CREATE TABLE IF NOT EXISTS policy_dependencies (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    depends_on_policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    dependency_type VARCHAR(20) DEFAULT 'required' CHECK (dependency_type IN ('required', 'optional')),
    reason TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(policy_id, depends_on_policy_id)
);

-- Policy templates table for storing reusable policy templates
CREATE TABLE IF NOT EXISTS policy_templates (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    code TEXT NOT NULL,
    config JSONB DEFAULT '{}',
    tags JSONB DEFAULT '[]',
    author VARCHAR(255),
    version VARCHAR(50) NOT NULL,
    is_public BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Policy logs table for detailed execution logging
CREATE TABLE IF NOT EXISTS policy_logs (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    execution_id INTEGER REFERENCES policy_executions(id) ON DELETE CASCADE,
    level VARCHAR(10) NOT NULL CHECK (level IN ('info', 'warn', 'error', 'debug')),
    message TEXT NOT NULL,
    context JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Policy performance metrics table for detailed performance tracking
CREATE TABLE IF NOT EXISTS policy_performance_metrics (
    id SERIAL PRIMARY KEY,
    policy_id VARCHAR(255) REFERENCES policies(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hour INTEGER NOT NULL CHECK (hour >= 0 AND hour <= 23),
    total_executions INTEGER DEFAULT 0,
    successful_executions INTEGER DEFAULT 0,
    failed_executions INTEGER DEFAULT 0,
    avg_execution_time DECIMAL(10,3) DEFAULT 0,
    min_execution_time INTEGER DEFAULT 0,
    max_execution_time INTEGER DEFAULT 0,
    p95_execution_time INTEGER DEFAULT 0,
    p99_execution_time INTEGER DEFAULT 0,
    memory_usage_mb DECIMAL(10,2) DEFAULT 0,
    cpu_usage_percent DECIMAL(5,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(policy_id, date, hour)
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_policies_status ON policies(status);
CREATE INDEX IF NOT EXISTS idx_policies_created_at ON policies(created_at);
CREATE INDEX IF NOT EXISTS idx_policies_marketplace_id ON policies(marketplace_id);

CREATE INDEX IF NOT EXISTS idx_policy_versions_policy_id ON policy_versions(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_versions_created_at ON policy_versions(created_at);

CREATE INDEX IF NOT EXISTS idx_policy_executions_policy_id ON policy_executions(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_executions_created_at ON policy_executions(created_at);
CREATE INDEX IF NOT EXISTS idx_policy_executions_success ON policy_executions(success);
CREATE INDEX IF NOT EXISTS idx_policy_executions_request_id ON policy_executions(request_id);

CREATE INDEX IF NOT EXISTS idx_policy_deployments_policy_id ON policy_deployments(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_deployments_environment ON policy_deployments(environment);
CREATE INDEX IF NOT EXISTS idx_policy_deployments_status ON policy_deployments(status);

CREATE INDEX IF NOT EXISTS idx_policy_dependencies_policy_id ON policy_dependencies(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_dependencies_depends_on ON policy_dependencies(depends_on_policy_id);

CREATE INDEX IF NOT EXISTS idx_policy_templates_category ON policy_templates(category);
CREATE INDEX IF NOT EXISTS idx_policy_templates_public ON policy_templates(is_public);

CREATE INDEX IF NOT EXISTS idx_policy_logs_policy_id ON policy_logs(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_logs_execution_id ON policy_logs(execution_id);
CREATE INDEX IF NOT EXISTS idx_policy_logs_level ON policy_logs(level);
CREATE INDEX IF NOT EXISTS idx_policy_logs_created_at ON policy_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_policy_performance_policy_id ON policy_performance_metrics(policy_id);
CREATE INDEX IF NOT EXISTS idx_policy_performance_date ON policy_performance_metrics(date);

-- Insert some default policy templates
INSERT INTO policy_templates (id, name, description, category, code, config, tags, author, version, is_public) VALUES
(
    'template_security_headers',
    'Security Headers',
    'Adds essential security headers to all responses',
    'security',
    '// Security Headers Policy Template
module.exports = async function securityHeaders(request, reply, options) {
  // Add security headers to response
  reply.header(''X-Content-Type-Options'', ''nosniff'');
  reply.header(''X-Frame-Options'', ''DENY'');
  reply.header(''X-XSS-Protection'', ''1; mode=block'');
  reply.header(''Strict-Transport-Security'', ''max-age=31536000; includeSubDomains'');
  reply.header(''Referrer-Policy'', ''strict-origin-when-cross-origin'');
  
  // Content Security Policy
  const csp = config.csp || "default-src ''self''";
  reply.header(''Content-Security-Policy'', csp);
  
  log.info(''Security headers added to response'');
  return request;
};',
    '{"priority": 10, "timeout": 1000, "critical": false, "hooks": ["onResponse"], "csp": "default-src ''self''"}',
    '["security", "headers", "cors", "csp"]',
    'System',
    '1.0.0',
    true
),
(
    'template_request_validator',
    'Request Validator',
    'Validates incoming requests with configurable rules',
    'validation',
    '// Request Validator Policy Template
module.exports = async function requestValidator(request, reply, options) {
  // Validate Content-Type for POST/PUT requests
  if ([''POST'', ''PUT'', ''PATCH''].includes(request.method)) {
    const contentType = request.headers[''content-type''];
    if (!contentType || !contentType.includes(''application/json'')) {
      return new Response(''Content-Type must be application/json'', { status: 400 });
    }
  }
  
  // Validate required headers
  const requiredHeaders = config.requiredHeaders || [];
  for (const header of requiredHeaders) {
    if (!request.headers[header.toLowerCase()]) {
      return new Response(`Missing required header: ${header}`, { status: 400 });
    }
  }
  
  log.info(`Request validation passed for ${request.method} ${request.url}`);
  return request;
};',
    '{"priority": 20, "timeout": 2000, "critical": true, "hooks": ["onRequest"], "requiredHeaders": ["Authorization"], "maxBodySize": 1048576}',
    '["validation", "schema", "json", "security"]',
    'System',
    '1.0.0',
    true
),
(
    'template_rate_limiter',
    'Rate Limiter',
    'Basic rate limiting with configurable limits',
    'rate-limiting',
    '// Rate Limiter Policy Template
module.exports = async function rateLimiter(request, reply, options) {
  const clientId = request.headers[''x-api-key''] || request.ip;
  const limit = config.limit || 100;
  const windowMs = config.windowMs || 60000;
  
  // Add rate limit headers
  reply.header(''X-RateLimit-Limit'', limit);
  reply.header(''X-RateLimit-Window'', windowMs);
  
  // In a real implementation, you would check against Redis or similar
  // For template purposes, we just add the headers
  log.info(`Rate limit check for ${clientId}: limit=${limit}, window=${windowMs}ms`);
  
  return request;
};',
    '{"priority": 30, "timeout": 1500, "critical": false, "hooks": ["onRequest"], "limit": 100, "windowMs": 60000}',
    '["rate-limiting", "throttling", "performance"]',
    'System',
    '1.0.0',
    true
),
(
    'template_response_transformer',
    'Response Transformer',
    'Transform and enrich API responses',
    'transformation',
    '// Response Transformer Policy Template
module.exports = async function responseTransformer(request, reply, options) {
  // Add metadata to response
  if (config.addMetadata) {
    const metadata = {
      timestamp: new Date().toISOString(),
      requestId: request.id || crypto.randomUUID(),
      version: config.apiVersion || ''1.0''
    };
    
    reply.header(''X-API-Metadata'', JSON.stringify(metadata));
  }
  
  // Add performance metrics
  if (config.addPerformanceMetrics && request.startTime) {
    const responseTime = Date.now() - request.startTime;
    reply.header(''X-Response-Time'', `${responseTime}ms`);
  }
  
  log.info(`Response transformed for ${request.method} ${request.url}`);
  return request;
};',
    '{"priority": 90, "timeout": 1000, "critical": false, "hooks": ["onResponse"], "addMetadata": true, "addPerformanceMetrics": true, "apiVersion": "1.0"}',
    '["transformation", "response", "metadata", "performance"]',
    'System',
    '1.0.0',
    true
);

-- Create a function to automatically create policy versions when policies are updated
CREATE OR REPLACE FUNCTION create_policy_version()
RETURNS TRIGGER AS $$
BEGIN
    -- Only create version if code or config changed
    IF OLD.code IS DISTINCT FROM NEW.code OR OLD.config IS DISTINCT FROM NEW.config THEN
        INSERT INTO policy_versions (policy_id, version, code, config, created_by, created_at)
        VALUES (NEW.id, NEW.version, NEW.code, NEW.config, NEW.created_by, NEW.updated_at);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic version creation
DROP TRIGGER IF EXISTS trigger_create_policy_version ON policies;
CREATE TRIGGER trigger_create_policy_version
    AFTER UPDATE ON policies
    FOR EACH ROW
    EXECUTE FUNCTION create_policy_version();

-- Create a function to aggregate policy performance metrics
CREATE OR REPLACE FUNCTION aggregate_policy_performance()
RETURNS void AS $$
BEGIN
    -- Aggregate hourly performance metrics from policy_executions
    INSERT INTO policy_performance_metrics (
        policy_id, date, hour, total_executions, successful_executions, failed_executions,
        avg_execution_time, min_execution_time, max_execution_time
    )
    SELECT 
        policy_id,
        DATE(created_at) as date,
        EXTRACT(HOUR FROM created_at) as hour,
        COUNT(*) as total_executions,
        SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_executions,
        SUM(CASE WHEN success = false THEN 1 ELSE 0 END) as failed_executions,
        AVG(execution_time) as avg_execution_time,
        MIN(execution_time) as min_execution_time,
        MAX(execution_time) as max_execution_time
    FROM policy_executions
    WHERE created_at >= NOW() - INTERVAL '2 hours'
    GROUP BY policy_id, DATE(created_at), EXTRACT(HOUR FROM created_at)
    ON CONFLICT (policy_id, date, hour) 
    DO UPDATE SET
        total_executions = EXCLUDED.total_executions,
        successful_executions = EXCLUDED.successful_executions,
        failed_executions = EXCLUDED.failed_executions,
        avg_execution_time = EXCLUDED.avg_execution_time,
        min_execution_time = EXCLUDED.min_execution_time,
        max_execution_time = EXCLUDED.max_execution_time;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON TABLE policies IS 'Stores custom policy definitions and metadata';
COMMENT ON TABLE policy_versions IS 'Tracks version history of policies';
COMMENT ON TABLE policy_executions IS 'Logs individual policy executions for monitoring and debugging';
COMMENT ON TABLE policy_deployments IS 'Tracks policy deployments across different environments';
COMMENT ON TABLE policy_dependencies IS 'Defines dependencies between policies';
COMMENT ON TABLE policy_templates IS 'Stores reusable policy templates';
COMMENT ON TABLE policy_logs IS 'Detailed execution logs for policies';
COMMENT ON TABLE policy_performance_metrics IS 'Aggregated performance metrics for policies';

COMMENT ON COLUMN policies.config IS 'JSON configuration for policy execution (priority, timeout, hooks, etc.)';
COMMENT ON COLUMN policies.marketplace_id IS 'Reference to marketplace policy if installed from marketplace';
COMMENT ON COLUMN policy_executions.execution_time IS 'Policy execution time in milliseconds';
COMMENT ON COLUMN policy_performance_metrics.p95_execution_time IS '95th percentile execution time in milliseconds';
COMMENT ON COLUMN policy_performance_metrics.p99_execution_time IS '99th percentile execution time in milliseconds';
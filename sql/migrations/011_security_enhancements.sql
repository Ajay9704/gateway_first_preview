-- Migration 011: Security Enhancements and Compliance Features
-- This migration adds tables and features for security monitoring, audit logging, and GDPR compliance

-- Create audit_logs table for administrative action logging
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id VARCHAR(100),
    details JSONB DEFAULT '{}',
    ip_address INET,
    user_agent TEXT,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create security_events table for security monitoring
CREATE TABLE IF NOT EXISTS security_events (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    ip_address INET,
    details JSONB DEFAULT '{}',
    severity VARCHAR(20) DEFAULT 'medium', -- low, medium, high, critical
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create data_access_logs table for GDPR compliance
CREATE TABLE IF NOT EXISTS data_access_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    accessed_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    data_type VARCHAR(100) NOT NULL,
    access_type VARCHAR(50) NOT NULL, -- read, export, delete, modify
    details JSONB DEFAULT '{}',
    ip_address INET,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create ip_whitelist table for IP filtering
CREATE TABLE IF NOT EXISTS ip_whitelist (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
    ip_address CIDR NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create ip_blacklist table for IP filtering
CREATE TABLE IF NOT EXISTS ip_blacklist (
    id SERIAL PRIMARY KEY,
    ip_address CIDR NOT NULL,
    reason TEXT,
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMP,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create security_settings table for tenant-specific security configuration
CREATE TABLE IF NOT EXISTS security_settings (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE UNIQUE,
    ip_whitelist_enabled BOOLEAN DEFAULT false,
    ip_blacklist_enabled BOOLEAN DEFAULT true,
    request_validation_enabled BOOLEAN DEFAULT true,
    attack_detection_enabled BOOLEAN DEFAULT true,
    max_request_size INTEGER DEFAULT 1048576, -- 1MB
    max_query_params INTEGER DEFAULT 100,
    rate_limit_per_ip INTEGER DEFAULT 1000,
    failed_login_threshold INTEGER DEFAULT 5,
    lockout_duration_minutes INTEGER DEFAULT 30,
    password_min_length INTEGER DEFAULT 8,
    password_require_special BOOLEAN DEFAULT true,
    session_timeout_minutes INTEGER DEFAULT 60,
    require_mfa BOOLEAN DEFAULT false,
    allowed_origins JSONB DEFAULT '[]',
    blocked_user_agents JSONB DEFAULT '[]',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create encrypted_data table for storing sensitive encrypted information
CREATE TABLE IF NOT EXISTS encrypted_data (
    id SERIAL PRIMARY KEY,
    data_type VARCHAR(100) NOT NULL,
    reference_id VARCHAR(100) NOT NULL,
    encrypted_value TEXT NOT NULL,
    encryption_key_id VARCHAR(100) NOT NULL,
    iv VARCHAR(100) NOT NULL,
    auth_tag VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(data_type, reference_id)
);

-- Create gdpr_requests table for tracking data subject requests
CREATE TABLE IF NOT EXISTS gdpr_requests (
    id SERIAL PRIMARY KEY,
    request_type VARCHAR(50) NOT NULL, -- export, delete, rectify, restrict
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- pending, processing, completed, rejected
    requested_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    request_details JSONB DEFAULT '{}',
    response_data JSONB DEFAULT '{}',
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create consent_records table for tracking user consent
CREATE TABLE IF NOT EXISTS consent_records (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    consent_type VARCHAR(100) NOT NULL, -- analytics, marketing, cookies, etc.
    consent_given BOOLEAN NOT NULL,
    consent_version VARCHAR(20) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add security-related columns to existing tables
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_count INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS backup_codes JSONB DEFAULT '[]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gdpr_consent_given BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gdpr_consent_date TIMESTAMP;

-- Add security columns to api_keys table
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS allowed_ips JSONB DEFAULT '[]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS blocked_ips JSONB DEFAULT '[]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS security_level VARCHAR(20) DEFAULT 'standard'; -- basic, standard, high
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS require_https BOOLEAN DEFAULT true;
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS allowed_origins JSONB DEFAULT '[]';

-- Add security columns to tenants table
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS security_tier VARCHAR(20) DEFAULT 'standard'; -- basic, standard, premium
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS data_residency VARCHAR(50) DEFAULT 'global'; -- global, eu, us
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS encryption_enabled BOOLEAN DEFAULT true;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_type ON audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON audit_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_id ON audit_logs(tenant_id);

CREATE INDEX IF NOT EXISTS idx_security_events_event_type ON security_events(event_type);
CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON security_events(user_id);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity);
CREATE INDEX IF NOT EXISTS idx_security_events_created_at ON security_events(created_at);
CREATE INDEX IF NOT EXISTS idx_security_events_ip_address ON security_events(ip_address);

CREATE INDEX IF NOT EXISTS idx_data_access_logs_user_id ON data_access_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_data_access_logs_accessed_user_id ON data_access_logs(accessed_user_id);
CREATE INDEX IF NOT EXISTS idx_data_access_logs_data_type ON data_access_logs(data_type);
CREATE INDEX IF NOT EXISTS idx_data_access_logs_access_type ON data_access_logs(access_type);
CREATE INDEX IF NOT EXISTS idx_data_access_logs_created_at ON data_access_logs(created_at);

CREATE INDEX IF NOT EXISTS idx_ip_whitelist_tenant_id ON ip_whitelist(tenant_id);
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_ip_address ON ip_whitelist(ip_address);
CREATE INDEX IF NOT EXISTS idx_ip_whitelist_is_active ON ip_whitelist(is_active);

CREATE INDEX IF NOT EXISTS idx_ip_blacklist_ip_address ON ip_blacklist(ip_address);
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_is_active ON ip_blacklist(is_active);
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_expires_at ON ip_blacklist(expires_at);

CREATE INDEX IF NOT EXISTS idx_encrypted_data_type_ref ON encrypted_data(data_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_encrypted_data_key_id ON encrypted_data(encryption_key_id);

CREATE INDEX IF NOT EXISTS idx_gdpr_requests_user_id ON gdpr_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_email ON gdpr_requests(email);
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_status ON gdpr_requests(status);
CREATE INDEX IF NOT EXISTS idx_gdpr_requests_request_type ON gdpr_requests(request_type);

CREATE INDEX IF NOT EXISTS idx_consent_records_user_id ON consent_records(user_id);
CREATE INDEX IF NOT EXISTS idx_consent_records_consent_type ON consent_records(consent_type);
CREATE INDEX IF NOT EXISTS idx_consent_records_created_at ON consent_records(created_at);

-- Add updated_at triggers for new tables
CREATE TRIGGER update_ip_whitelist_updated_at BEFORE UPDATE ON ip_whitelist FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ip_blacklist_updated_at BEFORE UPDATE ON ip_blacklist FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_security_settings_updated_at BEFORE UPDATE ON security_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_encrypted_data_updated_at BEFORE UPDATE ON encrypted_data FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_gdpr_requests_updated_at BEFORE UPDATE ON gdpr_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_consent_records_updated_at BEFORE UPDATE ON consent_records FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default security settings for existing tenants
INSERT INTO security_settings (tenant_id)
SELECT id FROM tenants 
WHERE id NOT IN (SELECT tenant_id FROM security_settings WHERE tenant_id IS NOT NULL);

-- Create a view for effective IP filtering rules
CREATE OR REPLACE VIEW effective_ip_rules AS
SELECT 
    t.id as tenant_id,
    t.name as tenant_name,
    ss.ip_whitelist_enabled,
    ss.ip_blacklist_enabled,
    COALESCE(
        jsonb_agg(
            DISTINCT jsonb_build_object(
                'ip', iw.ip_address::text,
                'description', iw.description,
                'type', 'whitelist'
            )
        ) FILTER (WHERE iw.id IS NOT NULL AND iw.is_active = true),
        '[]'::jsonb
    ) as whitelist_rules,
    COALESCE(
        jsonb_agg(
            DISTINCT jsonb_build_object(
                'ip', ib.ip_address::text,
                'reason', ib.reason,
                'expires_at', ib.expires_at,
                'type', 'blacklist'
            )
        ) FILTER (WHERE ib.id IS NOT NULL AND ib.is_active = true AND (ib.expires_at IS NULL OR ib.expires_at > NOW())),
        '[]'::jsonb
    ) as blacklist_rules
FROM tenants t
LEFT JOIN security_settings ss ON t.id = ss.tenant_id
LEFT JOIN ip_whitelist iw ON t.id = iw.tenant_id AND iw.is_active = true
LEFT JOIN ip_blacklist ib ON ib.is_active = true AND (ib.expires_at IS NULL OR ib.expires_at > NOW())
GROUP BY t.id, t.name, ss.ip_whitelist_enabled, ss.ip_blacklist_enabled;

-- Create a function to automatically clean up expired blacklist entries
CREATE OR REPLACE FUNCTION cleanup_expired_blacklist_entries()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    UPDATE ip_blacklist 
    SET is_active = false 
    WHERE expires_at IS NOT NULL 
      AND expires_at <= NOW() 
      AND is_active = true;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Create a function to get user's effective permissions including security context
CREATE OR REPLACE FUNCTION get_user_security_context(user_id_param INTEGER)
RETURNS JSONB AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'user_id', u.id,
        'email', u.email,
        'tenant_id', u.tenant_id,
        'roles', u.roles,
        'permissions', u.permissions,
        'mfa_enabled', u.mfa_enabled,
        'failed_login_count', u.failed_login_count,
        'locked_until', u.locked_until,
        'security_settings', jsonb_build_object(
            'ip_whitelist_enabled', ss.ip_whitelist_enabled,
            'ip_blacklist_enabled', ss.ip_blacklist_enabled,
            'request_validation_enabled', ss.request_validation_enabled,
            'attack_detection_enabled', ss.attack_detection_enabled,
            'require_mfa', ss.require_mfa,
            'session_timeout_minutes', ss.session_timeout_minutes
        )
    ) INTO result
    FROM users u
    LEFT JOIN security_settings ss ON u.tenant_id = ss.tenant_id
    WHERE u.id = user_id_param;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Insert sample security events for testing
INSERT INTO security_events (event_type, ip_address, details, severity) VALUES
('brute_force_attempt', '192.168.1.100', '{"failed_attempts": 5, "target_user": "admin@demo-company.com"}', 'high'),
('suspicious_request', '10.0.0.50', '{"attack_type": "SQL Injection", "blocked": true}', 'medium'),
('rate_limit_exceeded', '203.0.113.10', '{"requests_per_minute": 1500, "limit": 1000}', 'low');

-- Insert sample IP blacklist entries
INSERT INTO ip_blacklist (ip_address, reason, expires_at) VALUES
('192.168.1.100/32', 'Brute force attack detected', NOW() + INTERVAL '24 hours'),
('10.0.0.0/8', 'Internal network - should not access from outside', NULL),
('203.0.113.0/24', 'Known malicious IP range', NOW() + INTERVAL '7 days');

-- Create a scheduled job function for data retention cleanup (to be called by cron)
CREATE OR REPLACE FUNCTION scheduled_data_cleanup()
RETURNS JSONB AS $$
DECLARE
    cleanup_results JSONB;
    request_logs_deleted INTEGER;
    auth_logs_deleted INTEGER;
    security_events_deleted INTEGER;
    expired_blacklist_updated INTEGER;
BEGIN
    -- Delete old request logs (older than 1 year)
    DELETE FROM request_logs WHERE timestamp < NOW() - INTERVAL '1 year';
    GET DIAGNOSTICS request_logs_deleted = ROW_COUNT;
    
    -- Delete old authentication logs (older than 2 years)
    DELETE FROM authentication_logs WHERE created_at < NOW() - INTERVAL '2 years';
    GET DIAGNOSTICS auth_logs_deleted = ROW_COUNT;
    
    -- Delete old security events (older than 6 months)
    DELETE FROM security_events WHERE created_at < NOW() - INTERVAL '6 months';
    GET DIAGNOSTICS security_events_deleted = ROW_COUNT;
    
    -- Clean up expired blacklist entries
    SELECT cleanup_expired_blacklist_entries() INTO expired_blacklist_updated;
    
    -- Build results
    cleanup_results := jsonb_build_object(
        'request_logs_deleted', request_logs_deleted,
        'auth_logs_deleted', auth_logs_deleted,
        'security_events_deleted', security_events_deleted,
        'expired_blacklist_updated', expired_blacklist_updated,
        'cleanup_date', NOW()
    );
    
    -- Log the cleanup activity
    INSERT INTO audit_logs (user_id, action_type, resource_type, details, created_at)
    VALUES (NULL, 'scheduled_data_cleanup', 'system', cleanup_results, NOW());
    
    RETURN cleanup_results;
END;
$$ LANGUAGE plpgsql;

-- Grant necessary permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_logs TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON security_events TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON data_access_logs TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ip_whitelist TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ip_blacklist TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON security_settings TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON encrypted_data TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON gdpr_requests TO gateway_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON consent_records TO gateway_user;

GRANT USAGE ON SEQUENCE audit_logs_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE security_events_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE data_access_logs_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE ip_whitelist_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE ip_blacklist_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE security_settings_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE encrypted_data_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE gdpr_requests_id_seq TO gateway_user;
GRANT USAGE ON SEQUENCE consent_records_id_seq TO gateway_user;

GRANT SELECT ON effective_ip_rules TO gateway_user;
GRANT EXECUTE ON FUNCTION cleanup_expired_blacklist_entries() TO gateway_user;
GRANT EXECUTE ON FUNCTION get_user_security_context(INTEGER) TO gateway_user;
GRANT EXECUTE ON FUNCTION scheduled_data_cleanup() TO gateway_user;
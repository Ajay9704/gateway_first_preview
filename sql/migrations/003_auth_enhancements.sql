-- Migration 003: Authentication and Authorization Enhancements
-- This migration adds role-based access control and enhanced authentication features

-- Create roles table
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    permissions JSONB DEFAULT '[]',
    is_system_role BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create user_roles junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS user_roles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER REFERENCES roles(id) ON DELETE CASCADE,
    granted_by INTEGER REFERENCES users(id),
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    UNIQUE(user_id, role_id)
);

-- Add role and permission columns to existing tables
ALTER TABLE users ADD COLUMN IF NOT EXISTS roles JSONB DEFAULT '["user"]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '["read"]';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token VARCHAR(255);

-- Add enhanced fields to api_keys table
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS roles JSONB DEFAULT '["api_user"]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS ip_whitelist JSONB DEFAULT '[]';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS environment VARCHAR(50) DEFAULT 'production';
ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS scopes JSONB DEFAULT '[]';

-- Create refresh_tokens table for JWT refresh token management
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_revoked BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP,
    user_agent TEXT,
    ip_address INET
);

-- Create oauth_providers table for OAuth 2.0 integration
CREATE TABLE IF NOT EXISTS oauth_providers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    client_id VARCHAR(255) NOT NULL,
    client_secret VARCHAR(255) NOT NULL,
    authorization_url VARCHAR(500) NOT NULL,
    token_url VARCHAR(500) NOT NULL,
    user_info_url VARCHAR(500) NOT NULL,
    scopes JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create oauth_user_connections table
CREATE TABLE IF NOT EXISTS oauth_user_connections (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    provider_id INTEGER REFERENCES oauth_providers(id) ON DELETE CASCADE,
    provider_user_id VARCHAR(255) NOT NULL,
    access_token VARCHAR(1000),
    refresh_token VARCHAR(1000),
    token_expires_at TIMESTAMP,
    user_data JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(provider_id, provider_user_id)
);

-- Create authentication_logs table for security auditing
CREATE TABLE IF NOT EXISTS authentication_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    email VARCHAR(255),
    auth_method VARCHAR(50) NOT NULL, -- 'api_key', 'jwt', 'basic', 'oauth'
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(255),
    ip_address INET,
    user_agent TEXT,
    api_key_id INTEGER REFERENCES api_keys(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create session_tokens table for web session management
CREATE TABLE IF NOT EXISTS session_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_accessed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address INET,
    user_agent TEXT
);

-- Insert default system roles
INSERT INTO roles (name, description, permissions, is_system_role) VALUES
('super_admin', 'Super Administrator with full system access', '["*"]', true),
('admin', 'Administrator with tenant management access', '["admin", "read", "write", "delete", "manage_users", "manage_api_keys"]', true),
('developer', 'Developer with API access and limited management', '["read", "write", "manage_own_keys"]', true),
('user', 'Basic user with read access', '["read"]', true),
('api_user', 'API-only access for automated systems', '["api_access", "read"]', true)
ON CONFLICT (name) DO NOTHING;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at ON refresh_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_oauth_user_connections_user_id ON oauth_user_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_oauth_user_connections_provider ON oauth_user_connections(provider_id, provider_user_id);
CREATE INDEX IF NOT EXISTS idx_authentication_logs_user_id ON authentication_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_authentication_logs_created_at ON authentication_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_authentication_logs_success ON authentication_logs(success);
CREATE INDEX IF NOT EXISTS idx_session_tokens_user_id ON session_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_session_tokens_token_hash ON session_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_session_tokens_expires_at ON session_tokens(expires_at);

-- Add updated_at triggers for new tables
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_oauth_providers_updated_at BEFORE UPDATE ON oauth_providers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_oauth_user_connections_updated_at BEFORE UPDATE ON oauth_user_connections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Update existing users with default roles and permissions
UPDATE users SET 
    roles = '["user"]',
    permissions = '["read"]'
WHERE roles IS NULL OR permissions IS NULL;

-- Update existing API keys with default roles
UPDATE api_keys SET 
    roles = '["api_user"]',
    environment = 'production'
WHERE roles IS NULL;

-- Create a view for user permissions (combining direct permissions and role permissions)
CREATE OR REPLACE VIEW user_effective_permissions AS
SELECT 
    u.id as user_id,
    u.email,
    u.name,
    u.tenant_id,
    u.roles as direct_roles,
    u.permissions as direct_permissions,
    COALESCE(
        jsonb_agg(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL),
        '[]'::jsonb
    ) as assigned_roles,
    COALESCE(
        jsonb_agg(DISTINCT perm.value) FILTER (WHERE perm.value IS NOT NULL),
        '[]'::jsonb
    ) as effective_permissions
FROM users u
LEFT JOIN user_roles ur ON u.id = ur.user_id AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
LEFT JOIN roles r ON ur.role_id = r.id
LEFT JOIN LATERAL jsonb_array_elements_text(
    COALESCE(u.permissions, '[]'::jsonb) || COALESCE(r.permissions, '[]'::jsonb)
) AS perm(value) ON true
GROUP BY u.id, u.email, u.name, u.tenant_id, u.roles, u.permissions;

-- Insert sample OAuth provider (Google)
INSERT INTO oauth_providers (name, client_id, client_secret, authorization_url, token_url, user_info_url, scopes)
VALUES (
    'google',
    'your-google-client-id',
    'your-google-client-secret',
    'https://accounts.google.com/o/oauth2/v2/auth',
    'https://oauth2.googleapis.com/token',
    'https://www.googleapis.com/oauth2/v2/userinfo',
    '["openid", "email", "profile"]'
) ON CONFLICT (name) DO NOTHING;

-- Grant admin role to first user
INSERT INTO user_roles (user_id, role_id, granted_by)
SELECT u.id, r.id, u.id
FROM users u, roles r
WHERE u.email = 'admin@demo-company.com' 
  AND r.name = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur2 
    WHERE ur2.user_id = u.id AND ur2.role_id = r.id
  );
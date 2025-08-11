-- Migration for developer self-service features
-- This migration adds tables and columns needed for developer portal functionality

-- Add developer profiles table
CREATE TABLE IF NOT EXISTS developer_profiles (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    company VARCHAR(255),
    use_case TEXT,
    avatar_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Add subscriptions table for plan management
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    plan_id VARCHAR(100) NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    status VARCHAR(50) DEFAULT 'active',
    usage_limit INTEGER DEFAULT 1000,
    current_period_start DATE NOT NULL,
    current_period_end DATE NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Add invoices table for billing
CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    amount_cents INTEGER NOT NULL,
    status VARCHAR(50) DEFAULT 'pending',
    description TEXT,
    line_items JSONB DEFAULT '[]',
    pdf_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Add notification preferences table
CREATE TABLE IF NOT EXISTS notification_preferences (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    email_notifications BOOLEAN DEFAULT true,
    usage_alerts BOOLEAN DEFAULT true,
    billing_alerts BOOLEAN DEFAULT true,
    security_alerts BOOLEAN DEFAULT true,
    product_updates BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id)
);

-- Add payment methods table
CREATE TABLE IF NOT EXISTS payment_methods (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL, -- 'card', 'paypal', 'bank'
    provider_id VARCHAR(255), -- Stripe customer ID, PayPal ID, etc.
    last4 VARCHAR(4),
    brand VARCHAR(50),
    expiry_month INTEGER,
    expiry_year INTEGER,
    is_default BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Add developer sessions table for better session management
CREATE TABLE IF NOT EXISTS developer_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    INDEX(token_hash),
    INDEX(user_id, expires_at)
);

-- Update existing tables with developer-specific columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_token VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires TIMESTAMP;

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_request_logs_api_key_timestamp ON request_logs(api_key_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status ON subscriptions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_invoices_user_status ON invoices(user_id, status);
CREATE INDEX IF NOT EXISTS idx_usage_billing_user_period ON usage_billing(user_id, period_start);

-- Insert default subscription plans
INSERT INTO subscription_plans (id, name, price_cents, interval_type, features, limits, created_at) VALUES
('free', 'Free', 0, 'month', '["Basic API access", "1,000 requests/month", "Community support"]', '{"requests": 1000, "apiKeys": 2, "rateLimit": 100}', NOW()),
('starter', 'Starter', 2900, 'month', '["All Free features", "10,000 requests/month", "Email support", "Basic analytics"]', '{"requests": 10000, "apiKeys": 5, "rateLimit": 1000}', NOW()),
('pro', 'Professional', 9900, 'month', '["All Starter features", "100,000 requests/month", "Priority support", "Advanced analytics", "Custom rate limits"]', '{"requests": 100000, "apiKeys": 20, "rateLimit": 5000}', NOW()),
('enterprise', 'Enterprise', 29900, 'month', '["All Pro features", "Unlimited requests", "Dedicated support", "Custom integrations", "SLA guarantee"]', '{"requests": -1, "apiKeys": -1, "rateLimit": 10000}', NOW())
ON CONFLICT (id) DO NOTHING;

-- Create subscription plans table if it doesn't exist
CREATE TABLE IF NOT EXISTS subscription_plans (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price_cents INTEGER NOT NULL,
    interval_type VARCHAR(20) DEFAULT 'month', -- 'month' or 'year'
    features JSONB DEFAULT '[]',
    limits JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default free subscription for existing users
INSERT INTO subscriptions (user_id, plan_id, plan_name, status, usage_limit, current_period_start, current_period_end)
SELECT 
    id, 
    'free', 
    'Free', 
    'active', 
    1000,
    date_trunc('month', CURRENT_DATE),
    date_trunc('month', CURRENT_DATE) + INTERVAL '1 month' - INTERVAL '1 day'
FROM users 
WHERE role = 'developer' 
AND id NOT IN (SELECT user_id FROM subscriptions WHERE status = 'active')
ON CONFLICT DO NOTHING;

-- Insert default notification preferences for existing users
INSERT INTO notification_preferences (user_id)
SELECT id FROM users WHERE role = 'developer'
AND id NOT IN (SELECT user_id FROM notification_preferences)
ON CONFLICT DO NOTHING;

-- Add some sample invoice data for testing (optional)
-- This would typically be generated by the billing system
INSERT INTO invoices (user_id, invoice_number, invoice_date, due_date, amount_cents, status, description, line_items)
SELECT 
    u.id,
    'INV-' || LPAD(u.id::text, 6, '0') || '-001',
    CURRENT_DATE - INTERVAL '1 month',
    CURRENT_DATE - INTERVAL '1 month' + INTERVAL '30 days',
    2900,
    'paid',
    'Starter Plan - Monthly Subscription',
    '[{"description": "Starter Plan (Monthly)", "quantity": 1, "unitPrice": 2900, "total": 2900}]'
FROM users u
JOIN subscriptions s ON u.id = s.user_id
WHERE u.role = 'developer' 
AND s.plan_id = 'starter'
AND NOT EXISTS (SELECT 1 FROM invoices WHERE user_id = u.id)
LIMIT 5; -- Only add for first 5 users to avoid too much test data

-- Add triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_developer_profiles_updated_at BEFORE UPDATE ON developer_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_notification_preferences_updated_at BEFORE UPDATE ON notification_preferences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payment_methods_updated_at BEFORE UPDATE ON payment_methods FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
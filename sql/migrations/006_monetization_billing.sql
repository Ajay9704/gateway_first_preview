-- Migration 006: Enhanced monetization and billing system
-- This migration adds comprehensive billing, subscription, and payment processing tables

-- Create subscription_plans table for flexible plan management
CREATE TABLE IF NOT EXISTS subscription_plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    description TEXT,
    price_cents INTEGER NOT NULL DEFAULT 0,
    billing_interval VARCHAR(20) NOT NULL DEFAULT 'monthly', -- 'monthly', 'yearly'
    requests_included INTEGER NOT NULL DEFAULT 0,
    rate_limit_per_minute INTEGER NOT NULL DEFAULT 100,
    features JSONB DEFAULT '[]',
    overage_price_cents INTEGER DEFAULT 1, -- price per request over limit
    is_active BOOLEAN DEFAULT true,
    stripe_price_id VARCHAR(255), -- Stripe price ID for subscriptions
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create customer_billing_profiles table for Stripe customer data
CREATE TABLE IF NOT EXISTS customer_billing_profiles (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) UNIQUE NOT NULL,
    stripe_customer_id VARCHAR(255) UNIQUE,
    billing_email VARCHAR(255),
    company_name VARCHAR(255),
    billing_address JSONB DEFAULT '{}',
    tax_id VARCHAR(100),
    payment_method_id VARCHAR(255), -- Default payment method
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create subscriptions table for active subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    plan_id INTEGER REFERENCES subscription_plans(id) NOT NULL,
    stripe_subscription_id VARCHAR(255) UNIQUE,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- 'active', 'past_due', 'canceled', 'unpaid'
    current_period_start TIMESTAMP NOT NULL,
    current_period_end TIMESTAMP NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT false,
    canceled_at TIMESTAMP,
    trial_start TIMESTAMP,
    trial_end TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Enhanced usage_billing table with detailed tracking
DROP TABLE IF EXISTS usage_billing;
CREATE TABLE usage_billing (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    subscription_id INTEGER REFERENCES subscriptions(id),
    billing_period_start DATE NOT NULL,
    billing_period_end DATE NOT NULL,
    total_requests INTEGER DEFAULT 0,
    billable_requests INTEGER DEFAULT 0,
    included_requests INTEGER DEFAULT 0,
    overage_requests INTEGER DEFAULT 0,
    base_cost_cents INTEGER DEFAULT 0,
    overage_cost_cents INTEGER DEFAULT 0,
    total_cost_cents INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'invoiced', 'paid'
    invoice_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, billing_period_start, billing_period_end)
);

-- Create invoices table for billing records
CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    subscription_id INTEGER REFERENCES subscriptions(id),
    stripe_invoice_id VARCHAR(255) UNIQUE,
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'draft', -- 'draft', 'open', 'paid', 'void', 'uncollectible'
    subtotal_cents INTEGER NOT NULL DEFAULT 0,
    tax_cents INTEGER DEFAULT 0,
    total_cents INTEGER NOT NULL DEFAULT 0,
    amount_paid_cents INTEGER DEFAULT 0,
    amount_due_cents INTEGER DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'USD',
    billing_period_start DATE,
    billing_period_end DATE,
    due_date DATE,
    paid_at TIMESTAMP,
    invoice_pdf_url VARCHAR(500),
    hosted_invoice_url VARCHAR(500),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create invoice_line_items table for detailed billing breakdown
CREATE TABLE IF NOT EXISTS invoice_line_items (
    id SERIAL PRIMARY KEY,
    invoice_id INTEGER REFERENCES invoices(id) NOT NULL,
    description VARCHAR(500) NOT NULL,
    quantity INTEGER DEFAULT 1,
    unit_price_cents INTEGER NOT NULL,
    total_cents INTEGER NOT NULL,
    item_type VARCHAR(50) NOT NULL, -- 'subscription', 'usage', 'overage', 'tax'
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create payment_methods table for stored payment methods
CREATE TABLE IF NOT EXISTS payment_methods (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    stripe_payment_method_id VARCHAR(255) UNIQUE NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'card', 'bank_account', 'sepa_debit'
    card_brand VARCHAR(50),
    card_last4 VARCHAR(4),
    card_exp_month INTEGER,
    card_exp_year INTEGER,
    is_default BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create payment_transactions table for payment tracking
CREATE TABLE IF NOT EXISTS payment_transactions (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    invoice_id INTEGER REFERENCES invoices(id),
    stripe_payment_intent_id VARCHAR(255) UNIQUE,
    stripe_charge_id VARCHAR(255),
    amount_cents INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'USD',
    status VARCHAR(50) NOT NULL, -- 'pending', 'succeeded', 'failed', 'canceled', 'refunded'
    payment_method_id INTEGER REFERENCES payment_methods(id),
    failure_code VARCHAR(100),
    failure_message TEXT,
    refunded_amount_cents INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    processed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create billing_events table for audit trail
CREATE TABLE IF NOT EXISTS billing_events (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    event_type VARCHAR(100) NOT NULL, -- 'subscription_created', 'invoice_paid', 'payment_failed', etc.
    object_type VARCHAR(50) NOT NULL, -- 'subscription', 'invoice', 'payment'
    object_id INTEGER NOT NULL,
    stripe_event_id VARCHAR(255),
    event_data JSONB DEFAULT '{}',
    processed BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create usage_aggregations table for efficient billing calculations
CREATE TABLE IF NOT EXISTS usage_aggregations (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER REFERENCES tenants(id) NOT NULL,
    api_key_id INTEGER REFERENCES api_keys(id),
    aggregation_date DATE NOT NULL,
    aggregation_hour INTEGER, -- 0-23 for hourly, NULL for daily
    request_count INTEGER DEFAULT 0,
    billable_request_count INTEGER DEFAULT 0,
    total_response_time INTEGER DEFAULT 0,
    error_count INTEGER DEFAULT 0,
    bytes_transferred BIGINT DEFAULT 0,
    unique_endpoints INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(tenant_id, api_key_id, aggregation_date, aggregation_hour)
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_customer_billing_profiles_tenant ON customer_billing_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_customer_billing_profiles_stripe ON customer_billing_profiles(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant ON subscriptions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_usage_billing_tenant_period ON usage_billing(tenant_id, billing_period_start, billing_period_end);
CREATE INDEX IF NOT EXISTS idx_usage_billing_status ON usage_billing(status);
CREATE INDEX IF NOT EXISTS idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_stripe ON invoices(stripe_invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_line_items_invoice ON invoice_line_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_methods_tenant ON payment_methods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_methods_default ON payment_methods(tenant_id, is_default) WHERE is_default = true;
CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant ON payment_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_billing_events_tenant ON billing_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_billing_events_type ON billing_events(event_type);
CREATE INDEX IF NOT EXISTS idx_billing_events_processed ON billing_events(processed) WHERE processed = false;
CREATE INDEX IF NOT EXISTS idx_usage_aggregations_tenant_date ON usage_aggregations(tenant_id, aggregation_date);
CREATE INDEX IF NOT EXISTS idx_usage_aggregations_api_key ON usage_aggregations(api_key_id, aggregation_date);

-- Add updated_at triggers
CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_customer_billing_profiles_updated_at BEFORE UPDATE ON customer_billing_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_usage_billing_updated_at BEFORE UPDATE ON usage_billing FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payment_methods_updated_at BEFORE UPDATE ON payment_methods FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_usage_aggregations_updated_at BEFORE UPDATE ON usage_aggregations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default subscription plans
INSERT INTO subscription_plans (name, display_name, description, price_cents, billing_interval, requests_included, rate_limit_per_minute, features, overage_price_cents, stripe_price_id) VALUES
('free', 'Free', 'Perfect for getting started with API development', 0, 'monthly', 10000, 100, '["Basic API access", "Community support", "10K requests/month"]', 1, NULL),
('starter', 'Starter', 'Great for small projects and prototypes', 2900, 'monthly', 100000, 500, '["Enhanced API access", "Email support", "100K requests/month", "Basic analytics"]', 1, NULL),
('pro', 'Professional', 'Ideal for growing businesses and production apps', 9900, 'monthly', 1000000, 2000, '["Advanced API access", "Priority support", "1M requests/month", "Advanced analytics", "Custom domains"]', 1, NULL),
('enterprise', 'Enterprise', 'For large-scale applications with custom needs', 29900, 'monthly', 10000000, 10000, '["Unlimited API access", "24/7 phone support", "10M requests/month", "Custom integrations", "SLA guarantee", "Dedicated account manager"]', 1, NULL)
ON CONFLICT (name) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    price_cents = EXCLUDED.price_cents,
    requests_included = EXCLUDED.requests_included,
    rate_limit_per_minute = EXCLUDED.rate_limit_per_minute,
    features = EXCLUDED.features,
    overage_price_cents = EXCLUDED.overage_price_cents,
    updated_at = CURRENT_TIMESTAMP;

-- Create a view for subscription analytics
CREATE OR REPLACE VIEW subscription_analytics AS
SELECT 
    sp.name as plan_name,
    sp.display_name as plan_display_name,
    COUNT(s.id) as active_subscriptions,
    SUM(sp.price_cents) as monthly_recurring_revenue_cents,
    AVG(ub.total_requests) as avg_monthly_requests,
    SUM(ub.overage_requests) as total_overage_requests,
    SUM(ub.overage_cost_cents) as total_overage_revenue_cents
FROM subscription_plans sp
LEFT JOIN subscriptions s ON sp.id = s.plan_id AND s.status = 'active'
LEFT JOIN usage_billing ub ON s.id = ub.subscription_id 
    AND ub.billing_period_start >= DATE_TRUNC('month', CURRENT_DATE)
GROUP BY sp.id, sp.name, sp.display_name, sp.price_cents
ORDER BY sp.price_cents;

-- Create a view for tenant billing summary
CREATE OR REPLACE VIEW tenant_billing_summary AS
SELECT 
    t.id as tenant_id,
    t.name as tenant_name,
    t.slug as tenant_slug,
    sp.name as current_plan,
    sp.display_name as current_plan_display,
    s.status as subscription_status,
    s.current_period_start,
    s.current_period_end,
    cbp.stripe_customer_id,
    COALESCE(ub.total_requests, 0) as current_period_requests,
    COALESCE(ub.overage_requests, 0) as current_period_overage,
    COALESCE(ub.total_cost_cents, 0) as current_period_cost_cents,
    CASE 
        WHEN s.trial_end > CURRENT_TIMESTAMP THEN true 
        ELSE false 
    END as is_trial,
    s.trial_end
FROM tenants t
LEFT JOIN subscriptions s ON t.id = s.tenant_id AND s.status IN ('active', 'past_due', 'trialing')
LEFT JOIN subscription_plans sp ON s.plan_id = sp.id
LEFT JOIN customer_billing_profiles cbp ON t.id = cbp.tenant_id
LEFT JOIN usage_billing ub ON s.id = ub.subscription_id 
    AND ub.billing_period_start = DATE_TRUNC('month', CURRENT_DATE)::DATE;
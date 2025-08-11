-- Enhanced webhook system migration
-- This migration enhances the existing webhook system with event management,
-- retry logic, failure handling, and analytics

-- Add new columns to existing webhooks table
ALTER TABLE webhooks 
ADD COLUMN IF NOT EXISTS timeout INTEGER DEFAULT 10000,
ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
ADD COLUMN IF NOT EXISTS failure_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_failure_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS disabled_reason TEXT,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Create webhook deliveries table for tracking delivery attempts
CREATE TABLE IF NOT EXISTS webhook_deliveries (
    id SERIAL PRIMARY KEY,
    webhook_id INTEGER REFERENCES webhooks(id) ON DELETE CASCADE,
    event VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'retry')),
    attempt INTEGER NOT NULL DEFAULT 1,
    status_code INTEGER,
    response_time INTEGER, -- in milliseconds
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook_id ON webhook_deliveries(webhook_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_created_at ON webhook_deliveries(created_at);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_status ON webhook_deliveries(status);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_event ON webhook_deliveries(event);

-- Create composite index for analytics queries
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_analytics 
ON webhook_deliveries(webhook_id, created_at, status);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_webhook_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER webhook_updated_at_trigger
    BEFORE UPDATE ON webhooks
    FOR EACH ROW
    EXECUTE FUNCTION update_webhook_updated_at();

-- Insert sample webhook for testing (optional)
INSERT INTO webhooks (tenant_id, url, events, secret, description, timeout)
VALUES (
    1, 
    'https://webhook.site/test-endpoint', 
    ARRAY['api_key_created', 'rate_limit_exceeded'], 
    'test-secret-key',
    'Test webhook for development',
    15000
) ON CONFLICT DO NOTHING;

-- Create view for webhook analytics summary
CREATE OR REPLACE VIEW webhook_analytics_summary AS
SELECT 
    w.id,
    w.tenant_id,
    w.url,
    w.events,
    w.is_active,
    w.failure_count,
    w.last_failure_at,
    COUNT(wd.id) as total_deliveries,
    COUNT(CASE WHEN wd.status = 'success' THEN 1 END) as successful_deliveries,
    COUNT(CASE WHEN wd.status = 'failed' THEN 1 END) as failed_deliveries,
    COUNT(CASE WHEN wd.status = 'retry' THEN 1 END) as retry_attempts,
    AVG(wd.response_time) as avg_response_time,
    MAX(wd.created_at) as last_delivery_at,
    CASE 
        WHEN COUNT(wd.id) = 0 THEN 0
        ELSE ROUND((COUNT(CASE WHEN wd.status = 'success' THEN 1 END)::DECIMAL / COUNT(wd.id)) * 100, 2)
    END as success_rate
FROM webhooks w
LEFT JOIN webhook_deliveries wd ON w.id = wd.webhook_id
GROUP BY w.id, w.tenant_id, w.url, w.events, w.is_active, w.failure_count, w.last_failure_at;

-- Add comment to document the enhancement
COMMENT ON TABLE webhook_deliveries IS 'Tracks all webhook delivery attempts with retry logic and failure handling';
COMMENT ON VIEW webhook_analytics_summary IS 'Provides comprehensive analytics for webhook performance monitoring';
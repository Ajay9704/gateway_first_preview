// TypeScript interfaces for database models with validation

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  plan: 'free' | 'pro' | 'enterprise';
  rate_limit_per_minute: number;
  settings: Record<string, any>;
  billing_email?: string;
  subscription_id?: string;
  stripe_customer_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface User {
  id: number;
  email: string;
  name: string;
  tenant_id: number;
  password_hash?: string;
  role: 'admin' | 'user' | 'developer' | 'viewer';
  is_active: boolean;
  last_login_at?: Date;
  email_verified: boolean;
  mfa_enabled: boolean;
  mfa_secret?: string;
  created_at: Date;
  updated_at: Date;
}

export interface ApiKey {
  id: number;
  user_id: number;
  tenant_id: number;
  key_hash: string;
  name: string;
  permissions: string[];
  rate_limit: number;
  ip_whitelist: string[];
  environment: 'production' | 'staging' | 'development';
  scopes: string[];
  quota_limit?: number;
  quota_period: 'hourly' | 'daily' | 'weekly' | 'monthly';
  quota_reset_at?: Date;
  is_active: boolean;
  last_used_at?: Date;
  expires_at?: Date;
  created_at: Date;
}

export interface RequestLog {
  id: number;
  api_key_id?: number;
  tenant_id: number;
  request_id?: string;
  endpoint: string;
  method: string;
  status_code: number;
  response_time?: number;
  ip_address?: string;
  user_agent?: string;
  request_size?: number;
  response_size?: number;
  error_message?: string;
  upstream_url?: string;
  cache_hit: boolean;
  created_at: Date;
}

export interface Route {
  id: number;
  tenant_id: number;
  path: string;
  method: string;
  target_url: string;
  auth_required: boolean;
  rate_limit?: number;
  timeout: number;
  policies: PolicyConfig[];
  openapi_spec?: Record<string, any>;
  environment: 'production' | 'staging' | 'development';
  is_active: boolean;
  version: string;
  created_at: Date;
  updated_at: Date;
  created_by?: number;
}

export interface Environment {
  id: number;
  tenant_id: number;
  name: string;
  slug: string;
  description?: string;
  base_url?: string;
  settings: Record<string, any>;
  is_active: boolean;
  created_at: Date;
}

export interface Policy {
  id: number;
  tenant_id: number;
  name: string;
  description?: string;
  code: string;
  language: 'javascript' | 'typescript';
  version: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  created_by?: number;
}

export interface PolicyConfig {
  policy_id: number;
  config: Record<string, any>;
  order: number;
}

export interface Subscription {
  id: number;
  tenant_id: number;
  plan_id: string;
  stripe_subscription_id?: string;
  status: 'active' | 'canceled' | 'past_due' | 'unpaid' | 'trialing';
  current_period_start?: Date;
  current_period_end?: Date;
  trial_end?: Date;
  cancel_at_period_end: boolean;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface BillingPlan {
  id: number;
  name: string;
  slug: string;
  description?: string;
  price_cents: number;
  billing_interval: 'monthly' | 'yearly';
  request_limit?: number;
  features: string[];
  stripe_price_id?: string;
  is_active: boolean;
  created_at: Date;
}

export interface UsageBilling {
  id: number;
  tenant_id: number;
  api_key_id?: number;
  period_start: Date;
  period_end: Date;
  total_requests: number;
  billable_requests: number;
  overage_requests: number;
  amount_cents: number;
  cost_cents: number;
  status: 'pending' | 'billed' | 'paid' | 'failed';
  stripe_invoice_id?: string;
  created_at: Date;
}

export interface Webhook {
  id: number;
  tenant_id: number;
  url: string;
  events: string[];
  secret?: string;
  is_active: boolean;
  created_at: Date;
}

export interface WebhookDelivery {
  id: number;
  webhook_id: number;
  event_type: string;
  payload: Record<string, any>;
  response_status?: number;
  response_body?: string;
  attempt_count: number;
  delivered_at?: Date;
  next_retry_at?: Date;
  created_at: Date;
}

export interface AuditLog {
  id: number;
  tenant_id?: number;
  user_id?: number;
  action: string;
  resource_type?: string;
  resource_id?: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: Date;
}

export interface Session {
  id: number;
  user_id: number;
  session_token: string;
  refresh_token?: string;
  expires_at: Date;
  ip_address?: string;
  user_agent?: string;
  is_active: boolean;
  created_at: Date;
  last_accessed_at: Date;
}

export interface MetricsAggregate {
  id: number;
  tenant_id: number;
  api_key_id?: number;
  date: Date;
  hour?: number;
  total_requests: number;
  successful_requests: number;
  error_requests: number;
  avg_response_time?: number;
  total_bytes_in: number;
  total_bytes_out: number;
  unique_ips: number;
  created_at: Date;
}

export interface OpenApiSpec {
  id: number;
  tenant_id: number;
  name: string;
  version: string;
  spec: Record<string, any>;
  environment: 'production' | 'staging' | 'development';
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  created_by?: number;
}

// Input validation interfaces for creating/updating records
export interface CreateTenantInput {
  name: string;
  slug: string;
  plan?: 'free' | 'pro' | 'enterprise';
  rate_limit_per_minute?: number;
  settings?: Record<string, any>;
  billing_email?: string;
}

export interface CreateUserInput {
  email: string;
  name: string;
  tenant_id: number;
  password_hash?: string;
  role?: 'admin' | 'user' | 'developer' | 'viewer';
}

export interface CreateApiKeyInput {
  user_id: number;
  tenant_id: number;
  name: string;
  permissions?: string[];
  rate_limit?: number;
  ip_whitelist?: string[];
  environment?: 'production' | 'staging' | 'development';
  scopes?: string[];
  quota_limit?: number;
  quota_period?: 'hourly' | 'daily' | 'weekly' | 'monthly';
  expires_at?: Date;
}

export interface CreateRouteInput {
  tenant_id: number;
  path: string;
  method: string;
  target_url: string;
  auth_required?: boolean;
  rate_limit?: number;
  timeout?: number;
  policies?: PolicyConfig[];
  openapi_spec?: Record<string, any>;
  environment?: 'production' | 'staging' | 'development';
  version?: string;
  created_by?: number;
}

export interface CreatePolicyInput {
  tenant_id: number;
  name: string;
  description?: string;
  code: string;
  language?: 'javascript' | 'typescript';
  version?: string;
  created_by?: number;
}

export interface CreateWebhookInput {
  tenant_id: number;
  url: string;
  events: string[];
  secret?: string;
}

export interface LogRequestInput {
  api_key_id?: number;
  tenant_id: number;
  request_id?: string;
  endpoint: string;
  method: string;
  status_code: number;
  response_time?: number;
  ip_address?: string;
  user_agent?: string;
  request_size?: number;
  response_size?: number;
  error_message?: string;
  upstream_url?: string;
  cache_hit?: boolean;
}

// Database query result types
export interface ApiKeyWithUser extends ApiKey {
  user_name: string;
  user_email: string;
  tenant_name: string;
  tenant_slug: string;
}

export interface UsageStats {
  date: string;
  requests: number;
  avg_response_time: number;
  errors: number;
}

export interface TenantStats {
  total_requests: number;
  total_api_keys: number;
  active_users: number;
  error_rate: number;
  avg_response_time: number;
}

// Validation helper types
export type ValidationResult<T> = {
  isValid: boolean;
  errors: string[];
  data?: T;
};

// Additional interfaces for new database tables

export interface RateLimitBucket {
  id: number;
  identifier: string;
  bucket_type: 'api_key' | 'ip' | 'tenant' | 'custom';
  window_start: Date;
  window_size: number;
  current_count: number;
  max_count: number;
  created_at: Date;
  updated_at: Date;
}

export interface ApiKeyUsageStats {
  id: number;
  api_key_id: number;
  date: Date;
  hour?: number;
  endpoint?: string;
  method?: string;
  status_code?: number;
  request_count: number;
  total_response_time: number;
  min_response_time?: number;
  max_response_time?: number;
  error_count: number;
  bytes_in: number;
  bytes_out: number;
  created_at: Date;
}

export interface TenantUsageQuota {
  id: number;
  tenant_id: number;
  quota_type: 'requests' | 'bandwidth' | 'storage';
  period_type: 'hourly' | 'daily' | 'monthly';
  period_start: Date;
  period_end: Date;
  quota_limit: number;
  quota_used: number;
  created_at: Date;
  updated_at: Date;
}

export interface PolicyExecution {
  id: number;
  policy_id: number;
  request_id?: string;
  execution_time: number;
  success: boolean;
  error_message?: string;
  input_data?: Record<string, any>;
  output_data?: Record<string, any>;
  created_at: Date;
}

export interface DeveloperPortalUser {
  id: number;
  email: string;
  name: string;
  company?: string;
  password_hash: string;
  email_verified: boolean;
  verification_token?: string;
  reset_token?: string;
  reset_token_expires?: Date;
  last_login_at?: Date;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface DeveloperSubscription {
  id: number;
  developer_id: number;
  tenant_id: number;
  plan_slug: string;
  status: 'active' | 'suspended' | 'cancelled';
  api_key_id?: number;
  subscription_data: Record<string, any>;
  starts_at: Date;
  ends_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface ApiDocumentation {
  id: number;
  tenant_id: number;
  title: string;
  description?: string;
  version: string;
  openapi_spec: Record<string, any>;
  is_public: boolean;
  environment: 'production' | 'staging' | 'development';
  created_at: Date;
  updated_at: Date;
  created_by?: number;
}

export interface AlertRule {
  id: number;
  tenant_id: number;
  name: string;
  description?: string;
  metric_name: 'response_time' | 'error_rate' | 'request_count';
  condition: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  window_minutes: number;
  severity: 'info' | 'warning' | 'critical';
  notification_channels: string[];
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  created_by?: number;
}

export interface AlertIncident {
  id: number;
  alert_rule_id: number;
  tenant_id: number;
  status: 'open' | 'acknowledged' | 'resolved';
  triggered_at: Date;
  resolved_at?: Date;
  trigger_value: number;
  message?: string;
  metadata: Record<string, any>;
  acknowledged_by?: number;
  acknowledged_at?: Date;
}

export interface CacheEntry {
  id: number;
  cache_key: string;
  tenant_id?: number;
  endpoint: string;
  method: string;
  response_data: Record<string, any>;
  response_headers: Record<string, any>;
  status_code: number;
  ttl_seconds: number;
  created_at: Date;
  expires_at: Date;
}

// Input validation interfaces for new tables
export interface CreateRateLimitBucketInput {
  identifier: string;
  bucket_type: 'api_key' | 'ip' | 'tenant' | 'custom';
  window_start: Date;
  window_size: number;
  current_count?: number;
  max_count: number;
}

export interface CreateApiKeyUsageStatsInput {
  api_key_id: number;
  date: Date;
  hour?: number;
  endpoint?: string;
  method?: string;
  status_code?: number;
  request_count?: number;
  total_response_time?: number;
  min_response_time?: number;
  max_response_time?: number;
  error_count?: number;
  bytes_in?: number;
  bytes_out?: number;
}

export interface CreateTenantUsageQuotaInput {
  tenant_id: number;
  quota_type: 'requests' | 'bandwidth' | 'storage';
  period_type: 'hourly' | 'daily' | 'monthly';
  period_start: Date;
  period_end: Date;
  quota_limit: number;
  quota_used?: number;
}

export interface CreateDeveloperPortalUserInput {
  email: string;
  name: string;
  company?: string;
  password_hash: string;
  verification_token?: string;
}

export interface CreateDeveloperSubscriptionInput {
  developer_id: number;
  tenant_id: number;
  plan_slug: string;
  api_key_id?: number;
  subscription_data?: Record<string, any>;
  starts_at?: Date;
  ends_at?: Date;
}

export interface CreateApiDocumentationInput {
  tenant_id: number;
  title: string;
  description?: string;
  version: string;
  openapi_spec: Record<string, any>;
  is_public?: boolean;
  environment?: 'production' | 'staging' | 'development';
  created_by?: number;
}

export interface CreateAlertRuleInput {
  tenant_id: number;
  name: string;
  description?: string;
  metric_name: 'response_time' | 'error_rate' | 'request_count';
  condition: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  threshold: number;
  window_minutes?: number;
  severity?: 'info' | 'warning' | 'critical';
  notification_channels?: string[];
  created_by?: number;
}

export interface CreateCacheEntryInput {
  cache_key: string;
  tenant_id?: number;
  endpoint: string;
  method: string;
  response_data: Record<string, any>;
  response_headers?: Record<string, any>;
  status_code: number;
  ttl_seconds: number;
}

// Extended query result types
export interface ApiKeyUsageSummary {
  id: number;
  name: string;
  tenant_id: number;
  tenant_name: string;
  user_name: string;
  user_email: string;
  environment: string;
  is_active: boolean;
  created_at: Date;
  last_used_at?: Date;
  total_requests: number;
  avg_response_time: number;
  total_errors: number;
  total_bytes_in: number;
  total_bytes_out: number;
}

export interface TenantAnalyticsSummary {
  id: number;
  name: string;
  slug: string;
  plan: string;
  total_users: number;
  total_api_keys: number;
  active_api_keys: number;
  total_requests_30d: number;
  avg_response_time_30d: number;
  total_errors_30d: number;
  error_rate_30d: number;
}

export interface DeveloperPortalStats {
  total_developers: number;
  active_subscriptions: number;
  total_api_calls: number;
  popular_endpoints: Array<{
    endpoint: string;
    method: string;
    call_count: number;
  }>;
}

export interface AlertSummary {
  total_rules: number;
  active_rules: number;
  open_incidents: number;
  critical_incidents: number;
  recent_incidents: AlertIncident[];
}

// Database connection configuration
export interface DatabaseConfig {
  connectionString: string;
  max?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
  ssl?: boolean | object;
}
// Validation utilities for database models

import { 
  CreateTenantInput, 
  CreateUserInput, 
  CreateApiKeyInput, 
  CreateRouteInput,
  CreatePolicyInput,
  CreateWebhookInput,
  LogRequestInput,
  ValidationResult 
} from '../types/database';

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// URL validation regex
const URL_REGEX = /^https?:\/\/.+/;

// Slug validation regex (alphanumeric with hyphens)
const SLUG_REGEX = /^[a-z0-9-]+$/;

// API key name validation (alphanumeric, spaces, hyphens, underscores)
const API_KEY_NAME_REGEX = /^[a-zA-Z0-9\s\-_]+$/;

export function validateTenant(input: CreateTenantInput): ValidationResult<CreateTenantInput> {
  const errors: string[] = [];

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  }

  // Validate slug
  if (!input.slug || input.slug.trim().length === 0) {
    errors.push('Slug is required');
  } else if (input.slug.length > 100) {
    errors.push('Slug must be less than 100 characters');
  } else if (!SLUG_REGEX.test(input.slug)) {
    errors.push('Slug must contain only lowercase letters, numbers, and hyphens');
  }

  // Validate plan
  if (input.plan && !['free', 'pro', 'enterprise'].includes(input.plan)) {
    errors.push('Plan must be one of: free, pro, enterprise');
  }

  // Validate rate limit
  if (input.rate_limit_per_minute !== undefined) {
    if (input.rate_limit_per_minute < 1 || input.rate_limit_per_minute > 100000) {
      errors.push('Rate limit per minute must be between 1 and 100000');
    }
  }

  // Validate billing email
  if (input.billing_email && !EMAIL_REGEX.test(input.billing_email)) {
    errors.push('Billing email must be a valid email address');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateUser(input: CreateUserInput): ValidationResult<CreateUserInput> {
  const errors: string[] = [];

  // Validate email
  if (!input.email || input.email.trim().length === 0) {
    errors.push('Email is required');
  } else if (!EMAIL_REGEX.test(input.email)) {
    errors.push('Email must be a valid email address');
  } else if (input.email.length > 255) {
    errors.push('Email must be less than 255 characters');
  }

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  }

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate role
  if (input.role && !['admin', 'user', 'developer', 'viewer'].includes(input.role)) {
    errors.push('Role must be one of: admin, user, developer, viewer');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateApiKey(input: CreateApiKeyInput): ValidationResult<CreateApiKeyInput> {
  const errors: string[] = [];

  // Validate user_id
  if (!input.user_id || input.user_id < 1) {
    errors.push('Valid user ID is required');
  }

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  } else if (!API_KEY_NAME_REGEX.test(input.name)) {
    errors.push('Name can only contain letters, numbers, spaces, hyphens, and underscores');
  }

  // Validate permissions
  if (input.permissions && !Array.isArray(input.permissions)) {
    errors.push('Permissions must be an array');
  }

  // Validate rate_limit
  if (input.rate_limit !== undefined) {
    if (input.rate_limit < 1 || input.rate_limit > 1000000) {
      errors.push('Rate limit must be between 1 and 1000000');
    }
  }

  // Validate ip_whitelist
  if (input.ip_whitelist && !Array.isArray(input.ip_whitelist)) {
    errors.push('IP whitelist must be an array');
  }

  // Validate environment
  if (input.environment && !['production', 'staging', 'development'].includes(input.environment)) {
    errors.push('Environment must be one of: production, staging, development');
  }

  // Validate scopes
  if (input.scopes && !Array.isArray(input.scopes)) {
    errors.push('Scopes must be an array');
  }

  // Validate quota_limit
  if (input.quota_limit !== undefined && input.quota_limit < 1) {
    errors.push('Quota limit must be greater than 0');
  }

  // Validate quota_period
  if (input.quota_period && !['hourly', 'daily', 'weekly', 'monthly'].includes(input.quota_period)) {
    errors.push('Quota period must be one of: hourly, daily, weekly, monthly');
  }

  // Validate expires_at
  if (input.expires_at && input.expires_at <= new Date()) {
    errors.push('Expiration date must be in the future');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateRoute(input: CreateRouteInput): ValidationResult<CreateRouteInput> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate path
  if (!input.path || input.path.trim().length === 0) {
    errors.push('Path is required');
  } else if (input.path.length > 500) {
    errors.push('Path must be less than 500 characters');
  } else if (!input.path.startsWith('/')) {
    errors.push('Path must start with /');
  }

  // Validate method
  const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
  if (!input.method || !validMethods.includes(input.method.toUpperCase())) {
    errors.push(`Method must be one of: ${validMethods.join(', ')}`);
  }

  // Validate target_url
  if (!input.target_url || input.target_url.trim().length === 0) {
    errors.push('Target URL is required');
  } else if (input.target_url.length > 500) {
    errors.push('Target URL must be less than 500 characters');
  } else if (!URL_REGEX.test(input.target_url)) {
    errors.push('Target URL must be a valid HTTP/HTTPS URL');
  }

  // Validate rate_limit
  if (input.rate_limit !== undefined && input.rate_limit < 1) {
    errors.push('Rate limit must be greater than 0');
  }

  // Validate timeout
  if (input.timeout !== undefined) {
    if (input.timeout < 1000 || input.timeout > 300000) {
      errors.push('Timeout must be between 1000ms and 300000ms (5 minutes)');
    }
  }

  // Validate environment
  if (input.environment && !['production', 'staging', 'development'].includes(input.environment)) {
    errors.push('Environment must be one of: production, staging, development');
  }

  // Validate version
  if (input.version && input.version.length > 20) {
    errors.push('Version must be less than 20 characters');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validatePolicy(input: CreatePolicyInput): ValidationResult<CreatePolicyInput> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  }

  // Validate code
  if (!input.code || input.code.trim().length === 0) {
    errors.push('Code is required');
  } else if (input.code.length > 100000) {
    errors.push('Code must be less than 100000 characters');
  }

  // Validate language
  if (input.language && !['javascript', 'typescript'].includes(input.language)) {
    errors.push('Language must be one of: javascript, typescript');
  }

  // Validate version
  if (input.version && input.version.length > 20) {
    errors.push('Version must be less than 20 characters');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateWebhook(input: CreateWebhookInput): ValidationResult<CreateWebhookInput> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate URL
  if (!input.url || input.url.trim().length === 0) {
    errors.push('URL is required');
  } else if (input.url.length > 500) {
    errors.push('URL must be less than 500 characters');
  } else if (!URL_REGEX.test(input.url)) {
    errors.push('URL must be a valid HTTP/HTTPS URL');
  }

  // Validate events
  if (!input.events || !Array.isArray(input.events) || input.events.length === 0) {
    errors.push('At least one event is required');
  } else {
    const validEvents = [
      'api_key.created', 'api_key.deleted', 'api_key.updated',
      'request.success', 'request.error', 'request.rate_limited',
      'user.created', 'user.updated', 'user.deleted',
      'tenant.updated', 'billing.invoice_created', 'billing.payment_failed'
    ];
    
    for (const event of input.events) {
      if (!validEvents.includes(event)) {
        errors.push(`Invalid event: ${event}. Valid events are: ${validEvents.join(', ')}`);
        break;
      }
    }
  }

  // Validate secret (optional)
  if (input.secret && input.secret.length > 255) {
    errors.push('Secret must be less than 255 characters');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateRequestLog(input: LogRequestInput): ValidationResult<LogRequestInput> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate endpoint
  if (!input.endpoint || input.endpoint.trim().length === 0) {
    errors.push('Endpoint is required');
  } else if (input.endpoint.length > 500) {
    errors.push('Endpoint must be less than 500 characters');
  }

  // Validate method
  const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
  if (!input.method || !validMethods.includes(input.method.toUpperCase())) {
    errors.push(`Method must be one of: ${validMethods.join(', ')}`);
  }

  // Validate status_code
  if (!input.status_code || input.status_code < 100 || input.status_code > 599) {
    errors.push('Status code must be between 100 and 599');
  }

  // Validate response_time
  if (input.response_time !== undefined && input.response_time < 0) {
    errors.push('Response time must be non-negative');
  }

  // Validate request_size and response_size
  if (input.request_size !== undefined && input.request_size < 0) {
    errors.push('Request size must be non-negative');
  }

  if (input.response_size !== undefined && input.response_size < 0) {
    errors.push('Response size must be non-negative');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

// Utility function to sanitize input data
export function sanitizeString(input: string): string {
  return input.trim().replace(/[<>]/g, '');
}

// Utility function to validate JSON
export function isValidJSON(str: string): boolean {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

// Utility function to validate IP address
export function isValidIP(ip: string): boolean {
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

// Additional validation functions for new database models

export function validateDeveloperPortalUser(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate email
  if (!input.email || input.email.trim().length === 0) {
    errors.push('Email is required');
  } else if (!EMAIL_REGEX.test(input.email)) {
    errors.push('Email must be a valid email address');
  } else if (input.email.length > 255) {
    errors.push('Email must be less than 255 characters');
  }

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  }

  // Validate company (optional)
  if (input.company && input.company.length > 255) {
    errors.push('Company must be less than 255 characters');
  }

  // Validate password_hash
  if (!input.password_hash || input.password_hash.trim().length === 0) {
    errors.push('Password hash is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateAlertRule(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate name
  if (!input.name || input.name.trim().length === 0) {
    errors.push('Name is required');
  } else if (input.name.length > 255) {
    errors.push('Name must be less than 255 characters');
  }

  // Validate metric_name
  const validMetrics = ['response_time', 'error_rate', 'request_count'];
  if (!input.metric_name || !validMetrics.includes(input.metric_name)) {
    errors.push(`Metric name must be one of: ${validMetrics.join(', ')}`);
  }

  // Validate condition
  const validConditions = ['gt', 'lt', 'eq', 'gte', 'lte'];
  if (!input.condition || !validConditions.includes(input.condition)) {
    errors.push(`Condition must be one of: ${validConditions.join(', ')}`);
  }

  // Validate threshold
  if (input.threshold === undefined || input.threshold < 0) {
    errors.push('Threshold must be a non-negative number');
  }

  // Validate window_minutes
  if (input.window_minutes !== undefined) {
    if (input.window_minutes < 1 || input.window_minutes > 1440) {
      errors.push('Window minutes must be between 1 and 1440 (24 hours)');
    }
  }

  // Validate severity
  if (input.severity && !['info', 'warning', 'critical'].includes(input.severity)) {
    errors.push('Severity must be one of: info, warning, critical');
  }

  // Validate notification_channels
  if (input.notification_channels && !Array.isArray(input.notification_channels)) {
    errors.push('Notification channels must be an array');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateApiDocumentation(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate title
  if (!input.title || input.title.trim().length === 0) {
    errors.push('Title is required');
  } else if (input.title.length > 255) {
    errors.push('Title must be less than 255 characters');
  }

  // Validate version
  if (!input.version || input.version.trim().length === 0) {
    errors.push('Version is required');
  } else if (input.version.length > 50) {
    errors.push('Version must be less than 50 characters');
  }

  // Validate openapi_spec
  if (!input.openapi_spec || typeof input.openapi_spec !== 'object') {
    errors.push('OpenAPI specification is required and must be an object');
  } else {
    // Basic OpenAPI validation
    if (!input.openapi_spec.openapi && !input.openapi_spec.swagger) {
      errors.push('OpenAPI specification must include openapi or swagger version');
    }
    if (!input.openapi_spec.info) {
      errors.push('OpenAPI specification must include info object');
    }
    if (!input.openapi_spec.paths) {
      errors.push('OpenAPI specification must include paths object');
    }
  }

  // Validate environment
  if (input.environment && !['production', 'staging', 'development'].includes(input.environment)) {
    errors.push('Environment must be one of: production, staging, development');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateTenantUsageQuota(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate quota_type
  const validQuotaTypes = ['requests', 'bandwidth', 'storage'];
  if (!input.quota_type || !validQuotaTypes.includes(input.quota_type)) {
    errors.push(`Quota type must be one of: ${validQuotaTypes.join(', ')}`);
  }

  // Validate period_type
  const validPeriodTypes = ['hourly', 'daily', 'monthly'];
  if (!input.period_type || !validPeriodTypes.includes(input.period_type)) {
    errors.push(`Period type must be one of: ${validPeriodTypes.join(', ')}`);
  }

  // Validate period_start and period_end
  if (!input.period_start || !(input.period_start instanceof Date)) {
    errors.push('Period start must be a valid date');
  }

  if (!input.period_end || !(input.period_end instanceof Date)) {
    errors.push('Period end must be a valid date');
  }

  if (input.period_start && input.period_end && input.period_start >= input.period_end) {
    errors.push('Period start must be before period end');
  }

  // Validate quota_limit
  if (!input.quota_limit || input.quota_limit < 1) {
    errors.push('Quota limit must be greater than 0');
  }

  // Validate quota_used
  if (input.quota_used !== undefined && input.quota_used < 0) {
    errors.push('Quota used must be non-negative');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

export function validateCacheEntry(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate cache_key
  if (!input.cache_key || input.cache_key.trim().length === 0) {
    errors.push('Cache key is required');
  } else if (input.cache_key.length > 255) {
    errors.push('Cache key must be less than 255 characters');
  }

  // Validate endpoint
  if (!input.endpoint || input.endpoint.trim().length === 0) {
    errors.push('Endpoint is required');
  } else if (input.endpoint.length > 500) {
    errors.push('Endpoint must be less than 500 characters');
  }

  // Validate method
  const validMethods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
  if (!input.method || !validMethods.includes(input.method.toUpperCase())) {
    errors.push(`Method must be one of: ${validMethods.join(', ')}`);
  }

  // Validate response_data
  if (!input.response_data || typeof input.response_data !== 'object') {
    errors.push('Response data is required and must be an object');
  }

  // Validate status_code
  if (!input.status_code || input.status_code < 100 || input.status_code > 599) {
    errors.push('Status code must be between 100 and 599');
  }

  // Validate ttl_seconds
  if (!input.ttl_seconds || input.ttl_seconds < 1) {
    errors.push('TTL seconds must be greater than 0');
  } else if (input.ttl_seconds > 86400) {
    errors.push('TTL seconds must not exceed 86400 (24 hours)');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

// Utility function to validate OpenAPI specification structure
export function validateOpenAPISpec(spec: any): ValidationResult<any> {
  const errors: string[] = [];

  if (!spec || typeof spec !== 'object') {
    errors.push('OpenAPI specification must be an object');
    return { isValid: false, errors };
  }

  // Check for required OpenAPI fields
  if (!spec.openapi && !spec.swagger) {
    errors.push('OpenAPI specification must include openapi or swagger version field');
  }

  if (!spec.info) {
    errors.push('OpenAPI specification must include info object');
  } else {
    if (!spec.info.title) {
      errors.push('OpenAPI info must include title');
    }
    if (!spec.info.version) {
      errors.push('OpenAPI info must include version');
    }
  }

  if (!spec.paths || typeof spec.paths !== 'object') {
    errors.push('OpenAPI specification must include paths object');
  }

  // Validate paths structure
  if (spec.paths) {
    Object.keys(spec.paths).forEach(path => {
      if (!path.startsWith('/')) {
        errors.push(`Path "${path}" must start with /`);
      }
      
      const pathItem = spec.paths[path];
      if (typeof pathItem !== 'object') {
        errors.push(`Path item for "${path}" must be an object`);
        return;
      }

      // Check for valid HTTP methods
      const validMethods = ['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'trace'];
      Object.keys(pathItem).forEach(method => {
        if (!validMethods.includes(method.toLowerCase()) && 
            !['parameters', 'summary', 'description', '$ref'].includes(method)) {
          errors.push(`Invalid HTTP method "${method}" in path "${path}"`);
        }
      });
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? spec : undefined
  };
}

// Utility function to validate rate limit bucket configuration
export function validateRateLimitBucket(input: any): ValidationResult<any> {
  const errors: string[] = [];

  // Validate identifier
  if (!input.identifier || input.identifier.trim().length === 0) {
    errors.push('Identifier is required');
  } else if (input.identifier.length > 255) {
    errors.push('Identifier must be less than 255 characters');
  }

  // Validate bucket_type
  const validBucketTypes = ['api_key', 'ip', 'tenant', 'custom'];
  if (!input.bucket_type || !validBucketTypes.includes(input.bucket_type)) {
    errors.push(`Bucket type must be one of: ${validBucketTypes.join(', ')}`);
  }

  // Validate window_start
  if (!input.window_start || !(input.window_start instanceof Date)) {
    errors.push('Window start must be a valid date');
  }

  // Validate window_size
  if (!input.window_size || input.window_size < 1) {
    errors.push('Window size must be greater than 0 seconds');
  } else if (input.window_size > 86400) {
    errors.push('Window size must not exceed 86400 seconds (24 hours)');
  }

  // Validate max_count
  if (!input.max_count || input.max_count < 1) {
    errors.push('Max count must be greater than 0');
  }

  // Validate current_count
  if (input.current_count !== undefined && input.current_count < 0) {
    errors.push('Current count must be non-negative');
  }

  if (input.current_count !== undefined && input.max_count && input.current_count > input.max_count) {
    errors.push('Current count cannot exceed max count');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}
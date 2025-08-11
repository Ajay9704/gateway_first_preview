// CommonJS version of validation utilities for tests

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// URL validation regex
const URL_REGEX = /^https?:\/\/.+/;

// Slug validation regex (alphanumeric with hyphens)
const SLUG_REGEX = /^[a-z0-9-]+$/;

// API key name validation (alphanumeric, spaces, hyphens, underscores)
const API_KEY_NAME_REGEX = /^[a-zA-Z0-9\s\-_]+$/;

function validateTenant(input) {
  const errors = [];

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

function validateUser(input) {
  const errors = [];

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

// Utility function to sanitize input data
function sanitizeString(input) {
  return input.trim().replace(/[<>]/g, '');
}

// Utility function to validate JSON
function isValidJSON(str) {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

// Utility function to validate IP address
function isValidIP(ip) {
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

function validateApiKey(input) {
  const errors = [];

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

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

function validateRoute(input) {
  const errors = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate path
  if (!input.path || input.path.trim().length === 0) {
    errors.push('Path is required');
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
  } else if (!URL_REGEX.test(input.target_url)) {
    errors.push('Target URL must be a valid HTTP/HTTPS URL');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

function validatePolicy(input) {
  const errors = [];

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
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

function validateWebhook(input) {
  const errors = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate URL
  if (!input.url || input.url.trim().length === 0) {
    errors.push('URL is required');
  } else if (!URL_REGEX.test(input.url)) {
    errors.push('URL must be a valid HTTP/HTTPS URL');
  }

  // Validate events
  if (!input.events || !Array.isArray(input.events) || input.events.length === 0) {
    errors.push('At least one event is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

function validateRequestLog(input) {
  const errors = [];

  // Validate tenant_id
  if (!input.tenant_id || input.tenant_id < 1) {
    errors.push('Valid tenant ID is required');
  }

  // Validate endpoint
  if (!input.endpoint || input.endpoint.trim().length === 0) {
    errors.push('Endpoint is required');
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

  return {
    isValid: errors.length === 0,
    errors,
    data: errors.length === 0 ? input : undefined
  };
}

module.exports = {
  validateTenant,
  validateUser,
  validateApiKey,
  validateRoute,
  validatePolicy,
  validateWebhook,
  validateRequestLog,
  sanitizeString,
  isValidJSON,
  isValidIP
};
# Security Enhancements and Compliance Features

This document outlines the comprehensive security enhancements and GDPR compliance features implemented in the API Gateway.

## Overview

The security enhancements provide multiple layers of protection including IP filtering, request validation, data encryption, audit logging, and GDPR compliance features.

## Features

### 1. IP Whitelisting and Blacklisting

#### IP Whitelist
- Tenant-specific IP whitelisting
- Support for individual IPs and CIDR notation
- Dynamic management through admin API
- Automatic enforcement at request level

#### IP Blacklist
- Global IP blacklisting with expiration support
- Automatic cleanup of expired entries
- Priority over whitelist rules
- Real-time blocking

#### Usage Example
```javascript
// Configure IP filtering middleware
app.register(async function (fastify) {
  await fastify.register(require('./plugins/security'));
  
  // Apply IP filtering to specific routes
  fastify.addHook('preHandler', fastify.ipFilter({
    whitelist: ['192.168.1.0/24', '10.0.0.100'],
    blacklist: ['192.168.1.100', '203.0.113.0/24']
  }));
});
```

### 2. Request Validation and Sanitization

#### Features
- HTML/XSS sanitization
- SQL injection detection
- Command injection prevention
- Path traversal protection
- Request size limits
- Query parameter limits

#### Attack Pattern Detection
- SQL Injection patterns
- XSS patterns
- Command injection patterns
- Path traversal patterns
- LDAP injection patterns
- XML injection patterns

#### Usage Example
```javascript
// Apply request validation middleware
fastify.addHook('preHandler', fastify.validateRequest({
  enableSanitization: true,
  enableAttackDetection: true,
  maxBodySize: 1024 * 1024, // 1MB
  maxQueryParams: 100
}));
```

### 3. Audit Logging

#### Administrative Actions
All administrative actions are automatically logged with:
- User ID and details
- Action type and resource
- IP address and user agent
- Timestamp and tenant context
- Request/response details

#### Security Events
Security events are logged with severity levels:
- **Critical**: System compromises, data breaches
- **High**: Attack attempts, authentication failures
- **Medium**: Suspicious activities, policy violations
- **Low**: Rate limit exceeded, validation failures

#### Data Access Logging
GDPR-compliant data access logging:
- User data exports
- Data modifications
- Data deletions
- Access patterns

### 4. Data Encryption

#### Sensitive Data Encryption
- AES-256-GCM encryption for sensitive data
- Secure key management
- Authenticated encryption with additional data (AEAD)
- Automatic IV generation

#### Password Hashing
- PBKDF2 with SHA-512
- 100,000 iterations
- Random salt generation
- Secure verification

#### Usage Example
```javascript
// Encrypt sensitive data
const encrypted = fastify.security.encryptSensitiveData('sensitive info');

// Hash passwords
const { hash, salt } = fastify.security.hashSensitiveData('password123');

// Verify password
const isValid = fastify.security.verifySensitiveData('password123', hash, salt);
```

### 5. GDPR Compliance Features

#### Right to Data Portability (Article 20)
- Complete user data export
- Structured JSON format
- All related data included
- Export metadata and audit trail

#### Right to Erasure (Article 17)
- Complete data deletion
- Anonymization options
- Configurable retention policies
- Audit trail of deletions

#### Data Processing Records (Article 30)
- Processing activity documentation
- Legal basis tracking
- Data category mapping
- Retention period management

#### Usage Example
```javascript
// Export user data
const exportData = await fastify.gdpr.exportUserData(userId, requestedBy);

// Delete user data with options
const deletionResult = await fastify.gdpr.deleteUserData(userId, requestedBy, {
  anonymize: true,
  deleteApiKeys: true,
  deleteLogs: false,
  retainBilling: true
});

// Generate compliance report
const report = await fastify.gdpr.generateComplianceReport();
```

## API Endpoints

### IP Management

#### Get IP Whitelist
```http
GET /admin/security/ip-whitelist
Authorization: Bearer <admin-token>
```

#### Add IP to Whitelist
```http
POST /admin/security/ip-whitelist
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "ip_address": "192.168.1.100/32",
  "description": "Office network",
  "tenant_id": 1
}
```

#### Get IP Blacklist
```http
GET /admin/security/ip-blacklist
Authorization: Bearer <admin-token>
```

#### Add IP to Blacklist
```http
POST /admin/security/ip-blacklist
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "ip_address": "192.168.1.100/32",
  "reason": "Malicious activity detected",
  "expires_at": "2024-12-31T23:59:59Z"
}
```

### Security Settings

#### Get Security Settings
```http
GET /admin/security/security-settings/{tenant_id}
Authorization: Bearer <admin-token>
```

#### Update Security Settings
```http
PUT /admin/security/security-settings/{tenant_id}
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "ip_whitelist_enabled": true,
  "request_validation_enabled": true,
  "max_request_size": 2097152,
  "failed_login_threshold": 5,
  "require_mfa": false
}
```

### Audit and Monitoring

#### Get Audit Logs
```http
GET /admin/security/audit-logs?action_type=create&limit=100
Authorization: Bearer <admin-token>
```

#### Get Security Events
```http
GET /admin/security/security-events?severity=high&limit=50
Authorization: Bearer <admin-token>
```

#### Get Security Summary
```http
GET /admin/security/security-summary
Authorization: Bearer <admin-token>
```

### GDPR Operations

#### Export User Data
```http
POST /admin/security/gdpr/export
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "email": "user@example.com"
}
```

#### Delete User Data
```http
POST /admin/security/gdpr/delete
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "email": "user@example.com",
  "anonymize": true,
  "delete_api_keys": true,
  "delete_logs": false,
  "retain_billing": true
}
```

#### Get Compliance Report
```http
GET /admin/security/gdpr/compliance-report
Authorization: Bearer <admin-token>
```

## Database Schema

### Security Tables

#### audit_logs
- Tracks all administrative actions
- Includes user context and request details
- Indexed for efficient querying

#### security_events
- Records security-related events
- Severity-based classification
- Automatic cleanup policies

#### data_access_logs
- GDPR-compliant access logging
- Tracks data exports and modifications
- User consent tracking

#### ip_whitelist / ip_blacklist
- IP filtering rules
- CIDR notation support
- Expiration and cleanup

#### security_settings
- Tenant-specific security configuration
- Feature toggles and limits
- Policy enforcement settings

#### encrypted_data
- Secure storage for sensitive information
- Key rotation support
- Authenticated encryption

## Security Headers

The system automatically adds security headers to all responses:

```http
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'
```

## Configuration

### Environment Variables

```bash
# Encryption
ENCRYPTION_KEY=your-32-byte-encryption-key

# JWT Secrets
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret

# Admin API Key
ADMIN_API_KEY=your-admin-api-key

# Database
DATABASE_URL=postgresql://user:pass@localhost/gateway

# Redis (for caching)
REDIS_URL=redis://localhost:6379
```

### Security Settings

```javascript
// Default security settings
{
  ip_whitelist_enabled: false,
  ip_blacklist_enabled: true,
  request_validation_enabled: true,
  attack_detection_enabled: true,
  max_request_size: 1048576, // 1MB
  max_query_params: 100,
  rate_limit_per_ip: 1000,
  failed_login_threshold: 5,
  lockout_duration_minutes: 30,
  password_min_length: 8,
  password_require_special: true,
  session_timeout_minutes: 60,
  require_mfa: false
}
```

## Testing

### Security Tests

The security features include comprehensive tests:

```bash
# Run security tests
npm test tests/security-enhancements.test.js

# Run penetration tests
npm test tests/security.test.js
```

### Test Coverage

- IP filtering functionality
- Request validation and sanitization
- Attack pattern detection
- Data encryption/decryption
- Audit logging
- GDPR compliance operations
- API endpoint security
- Authentication bypass attempts
- Penetration testing scenarios

## Monitoring and Alerting

### Security Metrics

- Failed authentication attempts
- Blocked IP addresses
- Attack pattern detections
- Data access events
- GDPR requests

### Automated Cleanup

- Expired blacklist entries
- Old audit logs (configurable retention)
- Temporary security events
- Unused encrypted data

### Compliance Reporting

- Data subject counts
- Export/deletion requests
- Security event summaries
- Retention policy compliance

## Best Practices

### Implementation

1. **Enable IP filtering** for sensitive environments
2. **Configure request validation** with appropriate limits
3. **Monitor security events** regularly
4. **Implement data retention policies**
5. **Regular security audits** and penetration testing

### Operational

1. **Review audit logs** regularly
2. **Update blacklists** based on threat intelligence
3. **Monitor compliance metrics**
4. **Test GDPR procedures** periodically
5. **Keep security settings** up to date

### Development

1. **Sanitize all user input**
2. **Use parameterized queries**
3. **Implement proper error handling**
4. **Log security-relevant events**
5. **Follow secure coding practices**

## Compliance

This implementation helps achieve compliance with:

- **GDPR** (General Data Protection Regulation)
- **CCPA** (California Consumer Privacy Act)
- **SOC 2** (Service Organization Control 2)
- **ISO 27001** (Information Security Management)
- **PCI DSS** (Payment Card Industry Data Security Standard)

## Support

For security-related issues or questions:

1. Check the audit logs for detailed information
2. Review security event logs for patterns
3. Consult the compliance reports
4. Contact the security team for assistance

## Updates and Maintenance

- Regular security updates and patches
- Threat intelligence integration
- Compliance requirement updates
- Performance optimization
- Feature enhancements based on feedback
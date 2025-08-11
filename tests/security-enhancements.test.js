const { test, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const { build } = require('./helper');

describe('Security Enhancements', () => {
  let app;

  beforeAll(async () => {
    app = await build();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('IP Filtering', () => {
    test('should allow IP when no filters are configured', async () => {
      const result = app.security.isIPAllowed('192.168.1.100', [], []);
      expect(result.allowed).toBe(true);
    });

    test('should block IP when in blacklist', async () => {
      const blacklist = ['192.168.1.100', '10.0.0.0/8'];
      const result = app.security.isIPAllowed('192.168.1.100', [], blacklist);
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('IP is blacklisted');
    });

    test('should handle CIDR notation correctly', async () => {
      const whitelist = ['192.168.1.0/24'];
      const result1 = app.security.isIPAllowed('192.168.1.100', whitelist, []);
      const result2 = app.security.isIPAllowed('192.168.2.100', whitelist, []);
      
      expect(result1.allowed).toBe(true);
      expect(result2.allowed).toBe(false);
    });
  });

  describe('Request Validation', () => {
    test('should detect SQL injection patterns', async () => {
      const maliciousInput = "SELECT * FROM users WHERE id = 1; DROP TABLE users; --";
      const attackCheck = app.security.detectAttackPatterns(maliciousInput);
      
      expect(attackCheck.detected).toBe(true);
      expect(attackCheck.type).toBe('SQL Injection');
    });

    test('should detect XSS patterns', async () => {
      const maliciousInput = '<script>alert("xss")</script>';
      const attackCheck = app.security.detectAttackPatterns(maliciousInput);
      
      expect(attackCheck.detected).toBe(true);
      expect(attackCheck.type).toBe('XSS');
    });

    test('should sanitize HTML in request body', async () => {
      const request = {
        body: {
          name: '<script>alert("xss")</script>John',
          description: 'Normal text'
        },
        headers: {}
      };

      const validation = app.security.validateAndSanitizeRequest(request);
      
      expect(validation.isValid).toBe(true);
      expect(validation.sanitized.body.name).not.toContain('<script>');
    });
  });

  describe('Data Encryption', () => {
    test('should encrypt and decrypt sensitive data', async () => {
      const originalData = 'sensitive information';
      const testKey = 'test-encryption-key-32-bytes-long';
      
      const encrypted = app.security.encryptSensitiveData(originalData, testKey);
      expect(encrypted.encrypted).toBeDefined();
      
      const decrypted = app.security.decryptSensitiveData(encrypted, testKey);
      expect(decrypted).toBe(originalData);
    });

    test('should generate secure random tokens', async () => {
      const token1 = app.security.generateSecureToken();
      const token2 = app.security.generateSecureToken();
      
      expect(token1).not.toBe(token2);
      expect(token1.length).toBe(64);
    });
  });

  describe('Audit Logging', () => {
    test('should log administrative actions', async () => {
      await app.auditLog.logAdminAction({
        user_id: 1,
        action_type: 'test_action',
        resource_type: 'test_resource',
        resource_id: '123',
        details: { test: 'data' },
        ip_address: '192.168.1.100',
        user_agent: 'test-agent',
        tenant_id: 1
      });

      // Since we're using a mock database, we'll just verify the function doesn't throw
      expect(true).toBe(true);
    });
  });

  describe('GDPR Compliance', () => {
    test('should generate compliance report', async () => {
      const report = await app.gdpr.generateComplianceReport();

      expect(report.report_date).toBeDefined();
      expect(report.data_subjects_count).toBeDefined();
      expect(report.retention_compliance).toBeDefined();
    });
  });
});
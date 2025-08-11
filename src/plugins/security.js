const fp = require('fastify-plugin');
const crypto = require('crypto');
const validator = require('validator');
const rateLimit = require('@fastify/rate-limit');

async function securityPlugin(fastify, options) {
  
  // Security utilities
  fastify.decorate('security', {
    
    // IP whitelisting and blacklisting
    isIPAllowed(ip, whitelist = [], blacklist = []) {
      // Check blacklist first - if IP is blacklisted, deny immediately
      if (blacklist.length > 0 && this.isIPInList(ip, blacklist)) {
        return { allowed: false, reason: 'IP is blacklisted' };
      }
      
      // If whitelist exists and IP is not in it, deny
      if (whitelist.length > 0 && !this.isIPInList(ip, whitelist)) {
        return { allowed: false, reason: 'IP not in whitelist' };
      }
      
      return { allowed: true };
    },

    // Check if IP is in a list (supports CIDR notation)
    isIPInList(ip, ipList) {
      if (!ip || !Array.isArray(ipList)) return false;
      
      for (const entry of ipList) {
        if (entry.includes('/')) {
          // CIDR notation
          if (this.isIPInCIDR(ip, entry)) return true;
        } else {
          // Exact IP match
          if (ip === entry) return true;
        }
      }
      return false;
    },

    // Check if IP is in CIDR range
    isIPInCIDR(ip, cidr) {
      try {
        const [network, prefixLength] = cidr.split('/');
        const prefix = parseInt(prefixLength, 10);
        
        if (validator.isIP(ip, 4) && validator.isIP(network, 4)) {
          return this.isIPv4InCIDR(ip, network, prefix);
        } else if (validator.isIP(ip, 6) && validator.isIP(network, 6)) {
          return this.isIPv6InCIDR(ip, network, prefix);
        }
        return false;
      } catch (error) {
        fastify.log.warn('Invalid CIDR notation:', cidr);
        return false;
      }
    },

    // IPv4 CIDR check
    isIPv4InCIDR(ip, network, prefix) {
      const ipInt = this.ipv4ToInt(ip);
      const networkInt = this.ipv4ToInt(network);
      const mask = (0xffffffff << (32 - prefix)) >>> 0;
      
      return (ipInt & mask) === (networkInt & mask);
    },

    // IPv6 CIDR check (simplified)
    isIPv6InCIDR(ip, network, prefix) {
      // For IPv6, we'll use a simplified approach
      // In production, consider using a proper IPv6 library
      const ipParts = ip.split(':');
      const networkParts = network.split(':');
      const prefixBytes = Math.floor(prefix / 16);
      
      for (let i = 0; i < prefixBytes && i < Math.min(ipParts.length, networkParts.length); i++) {
        if (ipParts[i] !== networkParts[i]) return false;
      }
      return true;
    },

    // Convert IPv4 to integer
    ipv4ToInt(ip) {
      return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
    },

    // Request validation and sanitization
    validateAndSanitizeRequest(request) {
      const errors = [];
      const sanitized = {};

      // Validate and sanitize common fields
      if (request.body) {
        sanitized.body = this.sanitizeObject(request.body, errors);
      }

      if (request.query) {
        sanitized.query = this.sanitizeObject(request.query, errors);
      }

      if (request.params) {
        sanitized.params = this.sanitizeObject(request.params, errors);
      }

      // Validate headers
      const dangerousHeaders = ['x-forwarded-for', 'x-real-ip', 'host'];
      for (const header of dangerousHeaders) {
        if (request.headers[header]) {
          const sanitizedValue = this.sanitizeString(request.headers[header]);
          if (sanitizedValue !== request.headers[header]) {
            errors.push(`Header ${header} contains potentially dangerous content`);
          }
        }
      }

      return { sanitized, errors, isValid: errors.length === 0 };
    },

    // Sanitize object recursively
    sanitizeObject(obj, errors = []) {
      if (!obj || typeof obj !== 'object') return obj;
      
      const sanitized = Array.isArray(obj) ? [] : {};
      
      for (const [key, value] of Object.entries(obj)) {
        const sanitizedKey = this.sanitizeString(key);
        if (sanitizedKey !== key) {
          errors.push(`Object key "${key}" contains potentially dangerous content`);
        }
        
        if (typeof value === 'string') {
          sanitized[sanitizedKey] = this.sanitizeString(value);
        } else if (typeof value === 'object' && value !== null) {
          sanitized[sanitizedKey] = this.sanitizeObject(value, errors);
        } else {
          sanitized[sanitizedKey] = value;
        }
      }
      
      return sanitized;
    },

    // Sanitize string input
    sanitizeString(str) {
      if (typeof str !== 'string') return str;
      
      return str
        // Remove null bytes
        .replace(/\0/g, '')
        // Escape HTML entities
        .replace(/[<>'"&]/g, (match) => {
          const entities = {
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#x27;',
            '&': '&amp;'
          };
          return entities[match];
        })
        // Remove potential script injections
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        // Remove SQL injection patterns
        .replace(/(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/gi, '')
        // Limit length
        .substring(0, 10000);
    },

    // Generate secure random token
    generateSecureToken(length = 32) {
      return crypto.randomBytes(length).toString('hex');
    },

    // Hash sensitive data
    hashSensitiveData(data, salt = null) {
      const actualSalt = salt || crypto.randomBytes(16).toString('hex');
      const hash = crypto.pbkdf2Sync(data, actualSalt, 100000, 64, 'sha512').toString('hex');
      return { hash, salt: actualSalt };
    },

    // Verify hashed data
    verifySensitiveData(data, hash, salt) {
      const verifyHash = crypto.pbkdf2Sync(data, salt, 100000, 64, 'sha512').toString('hex');
      return hash === verifyHash;
    },

    // Encrypt sensitive data
    encryptSensitiveData(data, key = process.env.ENCRYPTION_KEY) {
      if (!key) {
        throw new Error('Encryption key not provided');
      }
      
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipher('aes-256-gcm', key);
      cipher.setAAD(Buffer.from('gateway-security', 'utf8'));
      
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      const authTag = cipher.getAuthTag();
      
      return {
        encrypted,
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex')
      };
    },

    // Decrypt sensitive data
    decryptSensitiveData(encryptedData, key = process.env.ENCRYPTION_KEY) {
      if (!key) {
        throw new Error('Encryption key not provided');
      }
      
      const { encrypted, iv, authTag } = encryptedData;
      const decipher = crypto.createDecipher('aes-256-gcm', key);
      decipher.setAAD(Buffer.from('gateway-security', 'utf8'));
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    },

    // Check for common attack patterns
    detectAttackPatterns(input) {
      if (typeof input !== 'string') return { detected: false };
      
      const patterns = [
        // SQL Injection
        /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b.*\b(FROM|WHERE|INTO)\b)/i,
        // XSS
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        /javascript:/i,
        /on\w+\s*=/i,
        // Command Injection
        /[;&|`$(){}[\]]/,
        // Path Traversal
        /\.\.[\/\\]/,
        // LDAP Injection
        /[()&|!]/,
        // XML Injection
        /<!(?:DOCTYPE|ENTITY)/i
      ];
      
      for (const pattern of patterns) {
        if (pattern.test(input)) {
          return { 
            detected: true, 
            pattern: pattern.toString(),
            type: this.getAttackType(pattern)
          };
        }
      }
      
      return { detected: false };
    },

    // Get attack type from pattern
    getAttackType(pattern) {
      const patternStr = pattern.toString();
      if (patternStr.includes('SELECT|INSERT')) return 'SQL Injection';
      if (patternStr.includes('script')) return 'XSS';
      if (patternStr.includes('[;&|`$()')) return 'Command Injection';
      if (patternStr.includes('\\.\\.')) return 'Path Traversal';
      if (patternStr.includes('[()&|!]')) return 'LDAP Injection';
      if (patternStr.includes('DOCTYPE|ENTITY')) return 'XML Injection';
      return 'Unknown';
    }
  });

  // IP filtering middleware
  fastify.decorate('ipFilter', (options = {}) => {
    const { whitelist = [], blacklist = [] } = options;
    
    return async function(request, reply) {
      const clientIP = request.ip;
      const ipCheck = fastify.security.isIPAllowed(clientIP, whitelist, blacklist);
      
      if (!ipCheck.allowed) {
        // Log security event
        await fastify.auditLog.logSecurityEvent({
          event_type: 'ip_blocked',
          user_id: request.user?.id,
          ip_address: clientIP,
          details: { reason: ipCheck.reason },
          severity: 'medium'
        });
        
        reply.code(403).send({
          error: 'Forbidden',
          message: 'Access denied from this IP address',
          code: 'IP_BLOCKED'
        });
        return;
      }
    };
  });

  // Request validation middleware
  fastify.decorate('validateRequest', (options = {}) => {
    const { 
      enableSanitization = true, 
      enableAttackDetection = true,
      maxBodySize = 1024 * 1024, // 1MB
      maxQueryParams = 100
    } = options;
    
    return async function(request, reply) {
      try {
        // Check request size
        if (request.body && JSON.stringify(request.body).length > maxBodySize) {
          reply.code(413).send({
            error: 'Payload Too Large',
            message: 'Request body exceeds maximum allowed size'
          });
          return;
        }

        // Check query parameter count
        if (request.query && Object.keys(request.query).length > maxQueryParams) {
          reply.code(400).send({
            error: 'Bad Request',
            message: 'Too many query parameters'
          });
          return;
        }

        // Validate and sanitize request
        if (enableSanitization) {
          const validation = fastify.security.validateAndSanitizeRequest(request);
          
          if (!validation.isValid) {
            await fastify.auditLog.logSecurityEvent({
              event_type: 'validation_failed',
              user_id: request.user?.id,
              ip_address: request.ip,
              details: { errors: validation.errors },
              severity: 'low'
            });
            
            reply.code(400).send({
              error: 'Bad Request',
              message: 'Request validation failed',
              details: validation.errors
            });
            return;
          }
          
          // Replace request data with sanitized versions
          if (validation.sanitized.body) request.body = validation.sanitized.body;
          if (validation.sanitized.query) request.query = validation.sanitized.query;
          if (validation.sanitized.params) request.params = validation.sanitized.params;
        }

        // Attack pattern detection
        if (enableAttackDetection) {
          const requestStr = JSON.stringify({
            body: request.body,
            query: request.query,
            params: request.params
          });
          
          const attackCheck = fastify.security.detectAttackPatterns(requestStr);
          
          if (attackCheck.detected) {
            await fastify.auditLog.logSecurityEvent({
              event_type: 'attack_detected',
              user_id: request.user?.id,
              ip_address: request.ip,
              details: { 
                attack_type: attackCheck.type,
                pattern: attackCheck.pattern
              },
              severity: 'high'
            });
            
            reply.code(400).send({
              error: 'Bad Request',
              message: 'Request contains potentially malicious content',
              code: 'ATTACK_DETECTED'
            });
            return;
          }
        }

      } catch (error) {
        fastify.log.error('Request validation error:', error);
        reply.code(500).send({
          error: 'Internal Server Error',
          message: 'Request validation failed'
        });
      }
    };
  });

  // Security headers middleware
  fastify.addHook('onSend', async (request, reply, payload) => {
    // Add security headers
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('X-XSS-Protection', '1; mode=block');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    
    // Add CSP header for HTML responses
    if (reply.getHeader('content-type')?.includes('text/html')) {
      reply.header('Content-Security-Policy', 
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' https:; connect-src 'self'");
    }
    
    return payload;
  });

  fastify.log.info('Security plugin registered successfully');
}

module.exports = fp(securityPlugin);
const fp = require('fastify-plugin');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

async function authPlugin(fastify, options) {
  
  // Enhanced utility functions
  fastify.decorate('auth', {
    // Hash API key for storage
    hashApiKey(apiKey) {
      return crypto.createHash('sha256').update(apiKey).digest('hex');
    },

    // Generate new API key
    generateApiKey() {
      return 'gw_' + crypto.randomBytes(32).toString('hex');
    },

    // Verify JWT token
    verifyJWT(token, secret = process.env.JWT_SECRET) {
      try {
        return jwt.verify(token, secret);
      } catch (error) {
        return null;
      }
    },

    // Generate JWT access token
    generateJWT(payload, expiresIn = process.env.JWT_EXPIRES_IN || '15m') {
      return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
    },

    // Generate JWT refresh token
    generateRefreshToken(payload) {
      return jwt.sign(payload, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
      });
    },

    // Verify refresh token
    verifyRefreshToken(token) {
      try {
        return jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
      } catch (error) {
        return null;
      }
    },

    // Hash password
    async hashPassword(password) {
      return await bcrypt.hash(password, 12);
    },

    // Verify password
    async verifyPassword(password, hash) {
      return await bcrypt.compare(password, hash);
    },

    // Check IP whitelist
    isIPWhitelisted(ip, whitelist) {
      if (!whitelist || whitelist.length === 0) return true;
      return whitelist.includes(ip);
    },

    // Parse Basic Auth header
    parseBasicAuth(authHeader) {
      if (!authHeader || !authHeader.startsWith('Basic ')) {
        return null;
      }
      
      try {
        const credentials = Buffer.from(authHeader.substring(6), 'base64').toString('utf-8');
        const colonIndex = credentials.indexOf(':');
        if (colonIndex === -1) {
          return null;
        }
        const username = credentials.substring(0, colonIndex);
        const password = credentials.substring(colonIndex + 1);
        return { username, password };
      } catch (error) {
        return null;
      }
    },

    // Check user permissions
    hasPermission(userPermissions, requiredPermission) {
      if (!userPermissions || !Array.isArray(userPermissions)) return false;
      if (userPermissions.includes('*') || userPermissions.includes('admin')) return true;
      return userPermissions.includes(requiredPermission);
    },

    // Check role-based access
    hasRole(userRoles, requiredRole) {
      if (!userRoles || !Array.isArray(userRoles)) return false;
      if (userRoles.includes('admin') || userRoles.includes('super_admin')) return true;
      return userRoles.includes(requiredRole);
    },

    // Validate OAuth 2.0 token (placeholder for external OAuth provider)
    async validateOAuthToken(token) {
      // This would integrate with external OAuth providers like Auth0, Google, etc.
      // For now, return null to indicate OAuth is not implemented
      return null;
    },

    // API Key authentication helper
    async authenticateApiKey(request, apiKey) {
      try {
        // Check cache first
        const keyHash = this.hashApiKey(apiKey);
        let keyData = await fastify.rateLimit.getCachedApiKey(keyHash);
        
        if (!keyData) {
          // Fetch from database
          keyData = await fastify.db.getApiKeyByHash(keyHash);
          
          if (!keyData) {
            return { success: false, error: 'Invalid API key' };
          }

          // Cache the key data
          await fastify.rateLimit.cacheApiKey(keyHash, keyData);
        }

        // Check if key is active
        if (!keyData.is_active) {
          return { success: false, error: 'API key is inactive' };
        }

        // Check expiration
        if (keyData.expires_at && new Date(keyData.expires_at) < new Date()) {
          return { success: false, error: 'API key has expired' };
        }

        // Check IP whitelist (if configured)
        const clientIP = request.ip;
        if (keyData.ip_whitelist && !this.isIPWhitelisted(clientIP, keyData.ip_whitelist)) {
          return { success: false, error: 'IP address not whitelisted' };
        }

        return {
          success: true,
          keyData,
          user: {
            id: keyData.user_id,
            email: keyData.email,
            name: keyData.user_name,
            tenant_id: keyData.tenant_id,
            permissions: keyData.permissions || [],
            roles: keyData.roles || []
          }
        };

      } catch (error) {
        fastify.log.error('API Key authentication error:', error);
        return { success: false, error: 'Authentication failed' };
      }
    },

    // Basic Auth authentication helper
    async authenticateBasicAuth(request, credentials) {
      try {
        // This would typically check against a user database
        // For now, we'll check against developer portal users
        const user = await fastify.db.getDeveloperByEmail(credentials.username);
        
        if (!user || !user.is_active) {
          return { success: false, error: 'Invalid credentials' };
        }

        const isValidPassword = await this.verifyPassword(credentials.password, user.password_hash);
        if (!isValidPassword) {
          return { success: false, error: 'Invalid credentials' };
        }

        return {
          success: true,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            tenant_id: user.tenant_id,
            permissions: user.permissions || ['read'],
            roles: user.roles || ['developer']
          }
        };

      } catch (error) {
        fastify.log.error('Basic Auth authentication error:', error);
        return { success: false, error: 'Authentication failed' };
      }
    }
  });

  // Multi-method authentication middleware
  fastify.decorate('authenticate', async function(request, reply) {
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'];
    
    try {
      // Try API Key authentication first
      if (apiKey) {
        const result = await fastify.auth.authenticateApiKey(request, apiKey);
        if (result.success) {
          request.apiKey = result.keyData;
          request.user = result.user;
          request.authMethod = 'api_key';
          return;
        }
      }

      // Try JWT authentication
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const payload = fastify.auth.verifyJWT(token);
        
        if (payload) {
          request.user = payload;
          request.authMethod = 'jwt';
          return;
        }
      }

      // Try Basic authentication
      if (authHeader && authHeader.startsWith('Basic ')) {
        const credentials = fastify.auth.parseBasicAuth(authHeader);
        if (credentials) {
          const result = await fastify.auth.authenticateBasicAuth(request, credentials);
          if (result.success) {
            request.user = result.user;
            request.authMethod = 'basic';
            return;
          }
        }
      }

      // Try OAuth 2.0 authentication
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const oauthUser = await fastify.auth.validateOAuthToken(token);
        if (oauthUser) {
          request.user = oauthUser;
          request.authMethod = 'oauth';
          return;
        }
      }

      // No valid authentication found
      reply.code(401).send({
        error: 'Unauthorized',
        message: 'Valid authentication required',
        supportedMethods: ['API Key (x-api-key header)', 'JWT Bearer token', 'Basic Auth', 'OAuth 2.0']
      });

    } catch (error) {
      fastify.log.error('Authentication error:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Authentication failed'
      });
    }
  });

  // Role-based authorization middleware
  fastify.decorate('requireRole', (requiredRole) => {
    return async function(request, reply) {
      if (!request.user) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Authentication required'
        });
        return;
      }

      if (!fastify.auth.hasRole(request.user.roles, requiredRole)) {
        reply.code(403).send({
          error: 'Forbidden',
          message: `Role '${requiredRole}' required`
        });
        return;
      }
    };
  });

  // Permission-based authorization middleware
  fastify.decorate('requirePermission', (requiredPermission) => {
    return async function(request, reply) {
      if (!request.user) {
        reply.code(401).send({
          error: 'Unauthorized',
          message: 'Authentication required'
        });
        return;
      }

      if (!fastify.auth.hasPermission(request.user.permissions, requiredPermission)) {
        reply.code(403).send({
          error: 'Forbidden',
          message: `Permission '${requiredPermission}' required`
        });
        return;
      }
    };
  });

  // Enhanced admin authentication with role checking
  fastify.decorate('authenticateAdmin', async function(request, reply) {
    // First try standard authentication
    await fastify.authenticate(request, reply);
    
    if (reply.sent) return; // Authentication failed
    
    // Check if user has admin role
    if (!fastify.auth.hasRole(request.user.roles, 'admin')) {
      // Fallback to admin API key
      const adminKey = request.headers['x-admin-key'];
      
      if (!adminKey || adminKey !== process.env.ADMIN_API_KEY) {
        reply.code(403).send({
          error: 'Forbidden',
          message: 'Admin access required'
        });
        return;
      }
      
      request.isAdmin = true;
    } else {
      request.isAdmin = true;
    }
  });

  // JWT-only authentication (for specific endpoints)
  fastify.decorate('authenticateJWT', async function(request, reply) {
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({
        error: 'Unauthorized',
        message: 'JWT Bearer token required'
      });
      return;
    }

    const token = authHeader.substring(7);
    const payload = fastify.auth.verifyJWT(token);
    
    if (!payload) {
      reply.code(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired JWT token'
      });
      return;
    }

    request.user = payload;
    request.authMethod = 'jwt';
  });



  fastify.log.info('Enhanced auth plugin registered successfully');
}

module.exports = fp(authPlugin);
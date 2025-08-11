// Authentication routes
async function authRoutes(fastify, options) {
  
  // Token refresh endpoint
  fastify.post('/auth/refresh', {
    schema: {
      description: 'Refresh JWT access token',
      tags: ['Authentication'],
      body: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
          refreshToken: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            accessToken: { type: 'string' },
            refreshToken: { type: 'string' },
            expiresIn: { type: 'number' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { refreshToken } = request.body;
    
    const payload = fastify.auth.verifyRefreshToken(refreshToken);
    if (!payload) {
      reply.code(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired refresh token'
      });
      return;
    }

    // Generate new tokens
    const newAccessToken = fastify.auth.generateJWT({
      id: payload.id,
      email: payload.email,
      tenant_id: payload.tenant_id,
      permissions: payload.permissions,
      roles: payload.roles
    });

    const newRefreshToken = fastify.auth.generateRefreshToken({
      id: payload.id,
      email: payload.email,
      tenant_id: payload.tenant_id
    });

    reply.send({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresIn: 15 * 60 // 15 minutes in seconds
    });
  });

  // Login endpoint for basic auth
  fastify.post('/auth/login', {
    schema: {
      description: 'Login with email and password',
      tags: ['Authentication'],
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 1 }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            accessToken: { type: 'string' },
            refreshToken: { type: 'string' },
            user: {
              type: 'object',
              properties: {
                id: { type: 'number' },
                email: { type: 'string' },
                name: { type: 'string' },
                roles: { type: 'array', items: { type: 'string' } },
                permissions: { type: 'array', items: { type: 'string' } }
              }
            },
            expiresIn: { type: 'number' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { email, password } = request.body;
    
    const credentials = { username: email, password };
    const result = await fastify.auth.authenticateBasicAuth(request, credentials);
    
    if (!result.success) {
      reply.code(401).send({
        error: 'Unauthorized',
        message: result.error
      });
      return;
    }

    // Generate tokens
    const accessToken = fastify.auth.generateJWT({
      id: result.user.id,
      email: result.user.email,
      tenant_id: result.user.tenant_id,
      permissions: result.user.permissions,
      roles: result.user.roles
    });

    const refreshToken = fastify.auth.generateRefreshToken({
      id: result.user.id,
      email: result.user.email,
      tenant_id: result.user.tenant_id
    });

    // Log successful authentication
    await fastify.db.logAuthentication({
      userId: result.user.id,
      email: result.user.email,
      authMethod: 'login',
      success: true,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']
    });

    reply.send({
      accessToken,
      refreshToken,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        roles: result.user.roles,
        permissions: result.user.permissions
      },
      expiresIn: 15 * 60 // 15 minutes in seconds
    });
  });

  // Logout endpoint
  fastify.post('/auth/logout', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Logout and revoke refresh token',
      tags: ['Authentication'],
      body: {
        type: 'object',
        properties: {
          refreshToken: { type: 'string' }
        }
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    const { refreshToken } = request.body;
    
    if (refreshToken) {
      // Revoke the refresh token
      const tokenHash = fastify.auth.hashApiKey(refreshToken);
      await fastify.db.revokeRefreshToken(tokenHash);
    }

    reply.send({
      message: 'Logged out successfully'
    });
  });

  // Get current user info
  fastify.get('/auth/me', {
    preHandler: [fastify.authenticate],
    schema: {
      description: 'Get current user information',
      tags: ['Authentication'],
      response: {
        200: {
          type: 'object',
          properties: {
            user: {
              type: 'object',
              properties: {
                id: { type: 'number' },
                email: { type: 'string' },
                name: { type: 'string' },
                tenant_id: { type: 'number' },
                roles: { type: 'array', items: { type: 'string' } },
                permissions: { type: 'array', items: { type: 'string' } },
                authMethod: { type: 'string' }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    reply.send({
      user: {
        ...request.user,
        authMethod: request.authMethod
      }
    });
  });
}

module.exports = authRoutes;
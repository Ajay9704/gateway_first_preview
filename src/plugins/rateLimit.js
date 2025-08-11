const fp = require('fastify-plugin');

async function rateLimitPlugin(fastify, options) {
  
  // Enhanced rate limiting middleware with dynamic limits
  fastify.decorate('rateLimitCheck', async function(request, reply) {
    if (!request.apiKey) {
      // Skip rate limiting for unauthenticated requests
      return;
    }

    const { id: keyId, rate_limit: baseLimit, tenant_id, roles = [], environment = 'production' } = request.apiKey;
    
    try {
      // Get dynamic rate limit based on roles and API tiers
      const dynamicLimit = await fastify.rateLimit.getDynamicRateLimit(keyId, baseLimit, roles, environment);
      
      // Check per-endpoint rate limiting
      const endpointLimit = await fastify.rateLimit.getEndpointRateLimit(request.url, request.method, tenant_id);
      
      // Use the most restrictive limit
      const effectiveLimit = Math.min(dynamicLimit, endpointLimit || dynamicLimit);
      
      const rateLimitKey = `api_key:${keyId}`;
      
      // Check rate limit using enhanced sliding window
      const result = await fastify.rateLimit.checkAdvancedSlidingWindow(
        rateLimitKey, 
        effectiveLimit, 
        60, // 1 minute window
        {
          keyId,
          tenantId: tenant_id,
          endpoint: request.url,
          method: request.method,
          roles
        }
      );

      // Add comprehensive rate limit headers
      reply.header('X-RateLimit-Limit', effectiveLimit);
      reply.header('X-RateLimit-Remaining', result.remaining);
      reply.header('X-RateLimit-Reset', result.resetTime);
      reply.header('X-RateLimit-Window', '60');
      reply.header('X-RateLimit-Policy', result.policy || 'sliding-window');

      if (!result.allowed) {
        // Log rate limit violation with enhanced details
        await fastify.db.logRequest({
          api_key_id: keyId,
          endpoint: request.url,
          method: request.method,
          status_code: 429,
          response_time: 0,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
          tenant_id,
          error_message: `Rate limit exceeded: ${result.current}/${effectiveLimit}`
        });

        // Record rate limit analytics
        await fastify.rateLimit.recordRateLimitEvent(keyId, tenant_id, {
          endpoint: request.url,
          method: request.method,
          limit: effectiveLimit,
          current: result.current,
          exceeded: true,
          policy: result.policy
        });

        // Trigger webhook for rate limit exceeded
        if (fastify.webhooks) {
          await fastify.webhooks.trigger(tenant_id, 'rate_limit_exceeded', {
            api_key_id: keyId,
            endpoint: request.url,
            method: request.method,
            current_usage: result.current,
            limit: effectiveLimit,
            policy: result.policy,
            timestamp: new Date().toISOString()
          });
        }

        reply.code(429).send({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded',
          code: 'RATE_LIMIT_EXCEEDED',
          details: {
            limit: effectiveLimit,
            current: result.current,
            resetTime: result.resetTime,
            retryAfter: Math.ceil((result.resetTime * 1000 - Date.now()) / 1000),
            policy: result.policy
          },
          documentation: 'https://docs.gateway.com/errors/RATE_LIMIT_EXCEEDED'
        });
        return;
      }

      // Store rate limit info for logging and analytics
      request.rateLimitInfo = {
        ...result,
        limit: effectiveLimit,
        policy: result.policy
      };

    } catch (error) {
      fastify.log.error('Rate limit check failed:', error);
      // Continue processing if rate limit check fails (fail open)
    }
  });

  // Enhanced per-tenant rate limiting with quota support
  fastify.decorate('tenantRateLimit', async function(request, reply) {
    if (!request.user || !request.user.tenant_id) {
      return;
    }

    const tenantId = request.user.tenant_id;
    
    try {
      // Get tenant configuration from database
      const tenantConfig = await fastify.db.getTenantConfig(tenantId);
      const tenantLimit = tenantConfig?.rate_limit_per_minute || 1000;
      
      // Check daily/monthly quotas
      const quotaCheck = await fastify.rateLimit.checkTenantQuota(tenantId);
      if (!quotaCheck.allowed) {
        reply.code(429).send({
          error: 'Quota Exceeded',
          message: `${quotaCheck.quotaType} quota exceeded`,
          code: 'QUOTA_EXCEEDED',
          details: {
            quotaType: quotaCheck.quotaType,
            limit: quotaCheck.limit,
            used: quotaCheck.used,
            resetTime: quotaCheck.resetTime
          }
        });
        return;
      }
      
      const rateLimitKey = `tenant:${tenantId}`;
      
      const result = await fastify.rateLimit.checkAdvancedSlidingWindow(
        rateLimitKey,
        tenantLimit,
        60, // 1 minute window
        {
          tenantId,
          endpoint: request.url,
          method: request.method
        }
      );

      reply.header('X-Tenant-RateLimit-Limit', tenantLimit);
      reply.header('X-Tenant-RateLimit-Remaining', result.remaining);
      reply.header('X-Tenant-RateLimit-Reset', result.resetTime);
      reply.header('X-Tenant-Quota-Remaining', quotaCheck.remaining);

      if (!result.allowed) {
        // Log tenant rate limit violation
        await fastify.db.logRequest({
          tenant_id: tenantId,
          endpoint: request.url,
          method: request.method,
          status_code: 429,
          response_time: 0,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
          error_message: `Tenant rate limit exceeded: ${result.current}/${tenantLimit}`
        });

        reply.code(429).send({
          error: 'Too Many Requests',
          message: 'Tenant rate limit exceeded',
          code: 'TENANT_RATE_LIMIT_EXCEEDED',
          details: {
            limit: tenantLimit,
            current: result.current,
            resetTime: result.resetTime,
            retryAfter: Math.ceil((result.resetTime * 1000 - Date.now()) / 1000)
          }
        });
        return;
      }

    } catch (error) {
      fastify.log.error('Tenant rate limit check failed:', error);
    }
  });

  // Enhanced IP-based rate limiting with adaptive limits
  fastify.decorate('ipRateLimit', async function(request, reply) {
    const clientIP = request.ip;
    const rateLimitKey = `ip:${clientIP}`;
    
    try {
      // Get adaptive IP limit based on behavior patterns
      const ipLimit = await fastify.rateLimit.getAdaptiveIPLimit(clientIP);
      
      const result = await fastify.rateLimit.checkAdvancedSlidingWindow(
        rateLimitKey,
        ipLimit,
        60,
        {
          ip: clientIP,
          endpoint: request.url,
          method: request.method
        }
      );

      reply.header('X-IP-RateLimit-Limit', ipLimit);
      reply.header('X-IP-RateLimit-Remaining', result.remaining);
      reply.header('X-IP-RateLimit-Reset', result.resetTime);

      if (!result.allowed) {
        // Log IP rate limit violation
        await fastify.db.logRequest({
          endpoint: request.url,
          method: request.method,
          status_code: 429,
          response_time: 0,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
          error_message: `IP rate limit exceeded: ${result.current}/${ipLimit}`
        });

        reply.code(429).send({
          error: 'Too Many Requests',
          message: 'IP rate limit exceeded',
          code: 'IP_RATE_LIMIT_EXCEEDED',
          details: {
            limit: ipLimit,
            current: result.current,
            resetTime: result.resetTime,
            retryAfter: Math.ceil((result.resetTime * 1000 - Date.now()) / 1000)
          }
        });
        return;
      }

    } catch (error) {
      fastify.log.error('IP rate limit check failed:', error);
    }
  });

  // Per-endpoint rate limiting
  fastify.decorate('endpointRateLimit', async function(request, reply) {
    const endpoint = request.url;
    const method = request.method;
    const tenantId = request.user?.tenant_id || request.apiKey?.tenant_id;
    
    if (!tenantId) return;
    
    try {
      const endpointLimit = await fastify.rateLimit.getEndpointRateLimit(endpoint, method, tenantId);
      if (!endpointLimit) return; // No specific endpoint limit configured
      
      const rateLimitKey = `endpoint:${tenantId}:${method}:${endpoint}`;
      
      const result = await fastify.rateLimit.checkAdvancedSlidingWindow(
        rateLimitKey,
        endpointLimit,
        60,
        {
          tenantId,
          endpoint,
          method
        }
      );

      reply.header('X-Endpoint-RateLimit-Limit', endpointLimit);
      reply.header('X-Endpoint-RateLimit-Remaining', result.remaining);
      reply.header('X-Endpoint-RateLimit-Reset', result.resetTime);

      if (!result.allowed) {
        reply.code(429).send({
          error: 'Too Many Requests',
          message: 'Endpoint rate limit exceeded',
          code: 'ENDPOINT_RATE_LIMIT_EXCEEDED',
          details: {
            endpoint,
            method,
            limit: endpointLimit,
            current: result.current,
            resetTime: result.resetTime
          }
        });
        return;
      }

    } catch (error) {
      fastify.log.error('Endpoint rate limit check failed:', error);
    }
  });

  fastify.log.info('Enhanced rate limit plugin registered successfully');
}

module.exports = fp(rateLimitPlugin);
const crypto = require('crypto');

async function policyRoutes(fastify, options) {
  // List all policies
  fastify.get('/admin/policies', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const policies = fastify.policyEngine.listPolicies();
      
      // Enrich with additional data from database if needed
      const enrichedPolicies = await Promise.all(
        policies.map(async (policy) => {
          // Get execution stats from database
          const stats = await fastify.db.query(`
            SELECT 
              COUNT(*) as total_executions,
              AVG(execution_time) as avg_execution_time,
              SUM(CASE WHEN success = false THEN 1 ELSE 0 END) as error_count
            FROM policy_executions 
            WHERE policy_id = $1 AND created_at >= NOW() - INTERVAL '24 hours'
          `, [policy.id]);
          
          return {
            ...policy,
            executionCount: parseInt(stats.rows[0]?.total_executions) || 0,
            avgExecutionTime: parseFloat(stats.rows[0]?.avg_execution_time) || 0,
            errorCount: parseInt(stats.rows[0]?.error_count) || 0
          };
        })
      );
      
      reply.send(enrichedPolicies);
    } catch (error) {
      fastify.log.error('Failed to list policies:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to list policies'
      });
    }
  });

  // Get specific policy
  fastify.get('/admin/policies/:policyId', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const policy = fastify.policyEngine.getPolicy(policyId);
      
      if (!policy) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      reply.send(policy);
    } catch (error) {
      fastify.log.error('Failed to get policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get policy'
      });
    }
  });

  // Create new policy
  fastify.post('/admin/policies', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['name', 'description', 'code'],
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          description: { type: 'string', maxLength: 1000 },
          code: { type: 'string', minLength: 1 },
          config: {
            type: 'object',
            properties: {
              priority: { type: 'number', minimum: 1, maximum: 1000 },
              timeout: { type: 'number', minimum: 100, maximum: 30000 },
              critical: { type: 'boolean' },
              hooks: {
                type: 'array',
                items: {
                  type: 'string',
                  enum: ['onRequest', 'onResponse', 'onError', 'onTimeout']
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { name, description, code, config = {} } = request.body;
      const policyId = `policy_${crypto.randomBytes(8).toString('hex')}`;
      
      // Set default config values
      const policyConfig = {
        priority: 100,
        timeout: 5000,
        critical: false,
        hooks: ['onRequest'],
        ...config
      };
      
      // Register policy with engine
      const result = fastify.policyEngine.registerPolicy(policyId, code, policyConfig);
      
      if (!result.success) {
        reply.code(400).send({
          error: 'Bad Request',
          message: 'Failed to register policy',
          details: result.error
        });
        return;
      }
      
      // Store policy metadata in database
      await fastify.db.query(`
        INSERT INTO policies (id, name, description, code, config, version, created_by, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `, [
        policyId,
        name,
        description,
        code,
        JSON.stringify(policyConfig),
        result.version,
        request.user.id || 'admin'
      ]);
      
      const policy = fastify.policyEngine.getPolicy(policyId);
      reply.code(201).send({
        ...policy,
        name,
        description
      });
      
    } catch (error) {
      fastify.log.error('Failed to create policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create policy'
      });
    }
  });

  // Update policy
  fastify.put('/admin/policies/:policyId', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 1, maxLength: 255 },
          description: { type: 'string', maxLength: 1000 },
          code: { type: 'string', minLength: 1 },
          config: {
            type: 'object',
            properties: {
              priority: { type: 'number', minimum: 1, maximum: 1000 },
              timeout: { type: 'number', minimum: 100, maximum: 30000 },
              critical: { type: 'boolean' },
              hooks: {
                type: 'array',
                items: {
                  type: 'string',
                  enum: ['onRequest', 'onResponse', 'onError', 'onTimeout']
                }
              }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const { name, description, code, config } = request.body;
      
      const existingPolicy = fastify.policyEngine.getPolicy(policyId);
      if (!existingPolicy) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      // If code is being updated, re-register the policy
      if (code) {
        const policyConfig = config || existingPolicy.config;
        const result = fastify.policyEngine.registerPolicy(policyId, code, policyConfig);
        
        if (!result.success) {
          reply.code(400).send({
            error: 'Bad Request',
            message: 'Failed to update policy',
            details: result.error
          });
          return;
        }
      }
      
      // Update policy metadata in database
      const updateFields = [];
      const updateValues = [];
      let paramIndex = 1;
      
      if (name) {
        updateFields.push(`name = $${paramIndex++}`);
        updateValues.push(name);
      }
      if (description) {
        updateFields.push(`description = $${paramIndex++}`);
        updateValues.push(description);
      }
      if (code) {
        updateFields.push(`code = $${paramIndex++}`);
        updateValues.push(code);
      }
      if (config) {
        updateFields.push(`config = $${paramIndex++}`);
        updateValues.push(JSON.stringify(config));
      }
      
      updateFields.push(`updated_at = NOW()`);
      updateValues.push(policyId);
      
      if (updateFields.length > 1) { // More than just updated_at
        await fastify.db.query(`
          UPDATE policies 
          SET ${updateFields.join(', ')}
          WHERE id = $${paramIndex}
        `, updateValues);
      }
      
      const updatedPolicy = fastify.policyEngine.getPolicy(policyId);
      reply.send(updatedPolicy);
      
    } catch (error) {
      fastify.log.error('Failed to update policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update policy'
      });
    }
  });

  // Delete policy
  fastify.delete('/admin/policies/:policyId', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      
      const success = fastify.policyEngine.removePolicy(policyId);
      if (!success) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      // Remove from database
      await fastify.db.query('DELETE FROM policies WHERE id = $1', [policyId]);
      
      reply.code(204).send();
      
    } catch (error) {
      fastify.log.error('Failed to delete policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to delete policy'
      });
    }
  });

  // Update policy status
  fastify.patch('/admin/policies/:policyId/status', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: {
            type: 'string',
            enum: ['active', 'inactive']
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const { status } = request.body;
      
      const success = fastify.policyEngine.updatePolicyStatus(policyId, status);
      if (!success) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      // Update status in database
      await fastify.db.query(`
        UPDATE policies 
        SET status = $1, updated_at = NOW()
        WHERE id = $2
      `, [status, policyId]);
      
      reply.send({ success: true, status });
      
    } catch (error) {
      fastify.log.error('Failed to update policy status:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to update policy status'
      });
    }
  });

  // Test policy
  fastify.post('/admin/policies/:policyId/test', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['request'],
        properties: {
          request: {
            type: 'object',
            required: ['method', 'url'],
            properties: {
              method: { type: 'string' },
              url: { type: 'string' },
              headers: { type: 'object' },
              body: {}
            }
          },
          context: {
            type: 'object',
            properties: {
              timestamp: { type: 'number' },
              requestId: { type: 'string' },
              ip: { type: 'string' }
            }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const { request: testRequest, context = {} } = request.body;
      
      const policy = fastify.policyEngine.getPolicy(policyId);
      if (!policy) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      // Create mock request and reply objects for testing
      const mockRequest = {
        ...testRequest,
        id: context.requestId || crypto.randomUUID(),
        ip: context.ip || '127.0.0.1',
        startTime: Date.now()
      };
      
      const mockReply = {
        headers: {},
        statusCode: 200,
        header(name, value) {
          this.headers[name] = value;
          return this;
        },
        code(statusCode) {
          this.statusCode = statusCode;
          return this;
        },
        send(payload) {
          this.body = payload;
          return this;
        }
      };
      
      const logs = [];
      const testContext = {
        request: mockRequest,
        reply: mockReply,
        options: {
          timestamp: context.timestamp || Date.now(),
          requestId: mockRequest.id
        }
      };
      
      // Override log functions to capture logs
      const originalLog = fastify.log;
      const mockLog = {
        info: (msg) => logs.push({ level: 'info', message: msg, timestamp: new Date().toISOString() }),
        warn: (msg) => logs.push({ level: 'warn', message: msg, timestamp: new Date().toISOString() }),
        error: (msg) => logs.push({ level: 'error', message: msg, timestamp: new Date().toISOString() })
      };
      
      let testResult;
      const startTime = Date.now();
      
      try {
        // Execute the policy
        const result = await policy.compiled(mockRequest, mockReply, testContext.options);
        const executionTime = Date.now() - startTime;
        
        testResult = {
          success: true,
          executionTime,
          result,
          logs,
          response: mockReply.body ? {
            status: mockReply.statusCode,
            headers: mockReply.headers,
            body: mockReply.body
          } : undefined
        };
        
      } catch (error) {
        const executionTime = Date.now() - startTime;
        
        testResult = {
          success: false,
          executionTime,
          error: error.message,
          logs: [
            ...logs,
            {
              level: 'error',
              message: error.message,
              timestamp: new Date().toISOString()
            }
          ]
        };
      }
      
      // Log test execution
      await fastify.db.query(`
        INSERT INTO policy_executions (policy_id, execution_time, success, error_message, created_at)
        VALUES ($1, $2, $3, $4, NOW())
      `, [
        policyId,
        testResult.executionTime,
        testResult.success,
        testResult.error || null
      ]);
      
      reply.send(testResult);
      
    } catch (error) {
      fastify.log.error('Failed to test policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to test policy'
      });
    }
  });

  // Validate policy code
  fastify.post('/admin/policies/validate', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['code'],
        properties: {
          code: { type: 'string', minLength: 1 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { code } = request.body;
      
      const validationResult = fastify.policyEngine.validatePolicyCode(code);
      reply.send(validationResult);
      
    } catch (error) {
      fastify.log.error('Failed to validate policy code:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to validate policy code'
      });
    }
  });

  // Get policy versions
  fastify.get('/admin/policies/:policyId/versions', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      
      const versions = fastify.policyEngine.getPolicyVersions(policyId);
      
      // Enrich with database data
      const enrichedVersions = await Promise.all(
        versions.map(async (version) => {
          const stats = await fastify.db.query(`
            SELECT 
              COUNT(*) as total_executions,
              AVG(execution_time) as avg_execution_time,
              SUM(CASE WHEN success = false THEN 1 ELSE 0 END) as error_count
            FROM policy_executions 
            WHERE policy_id = $1 AND version = $2
          `, [policyId, version.version]);
          
          return {
            ...version,
            size: Buffer.byteLength(version.code, 'utf8'),
            createdBy: 'admin', // This would come from the database
            executionStats: {
              totalExecutions: parseInt(stats.rows[0]?.total_executions) || 0,
              errorCount: parseInt(stats.rows[0]?.error_count) || 0,
              avgExecutionTime: parseFloat(stats.rows[0]?.avg_execution_time) || 0
            }
          };
        })
      );
      
      reply.send(enrichedVersions);
      
    } catch (error) {
      fastify.log.error('Failed to get policy versions:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get policy versions'
      });
    }
  });

  // Get policy execution stats
  fastify.get('/admin/policies/:policyId/stats', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const { timeRange = '24h' } = request.query;
      
      let interval;
      switch (timeRange) {
        case '1h':
          interval = '1 hour';
          break;
        case '24h':
          interval = '24 hours';
          break;
        case '7d':
          interval = '7 days';
          break;
        case '30d':
          interval = '30 days';
          break;
        default:
          interval = '24 hours';
      }
      
      const stats = await fastify.db.query(`
        SELECT 
          COUNT(*) as total_executions,
          SUM(CASE WHEN success = true THEN 1 ELSE 0 END) as successful_executions,
          SUM(CASE WHEN success = false THEN 1 ELSE 0 END) as error_executions,
          AVG(execution_time) as avg_execution_time
        FROM policy_executions 
        WHERE policy_id = $1 AND created_at >= NOW() - INTERVAL '${interval}'
      `, [policyId]);
      
      const trend = await fastify.db.query(`
        SELECT 
          DATE_TRUNC('hour', created_at) as timestamp,
          COUNT(*) as executions,
          SUM(CASE WHEN success = false THEN 1 ELSE 0 END) as errors,
          AVG(execution_time) as avg_time
        FROM policy_executions 
        WHERE policy_id = $1 AND created_at >= NOW() - INTERVAL '${interval}'
        GROUP BY DATE_TRUNC('hour', created_at)
        ORDER BY timestamp
      `, [policyId]);
      
      reply.send({
        totalExecutions: parseInt(stats.rows[0]?.total_executions) || 0,
        successfulExecutions: parseInt(stats.rows[0]?.successful_executions) || 0,
        errorExecutions: parseInt(stats.rows[0]?.error_executions) || 0,
        avgExecutionTime: parseFloat(stats.rows[0]?.avg_execution_time) || 0,
        executionTrend: trend.rows.map(row => ({
          timestamp: row.timestamp,
          executions: parseInt(row.executions),
          errors: parseInt(row.errors),
          avgTime: parseFloat(row.avg_time)
        }))
      });
      
    } catch (error) {
      fastify.log.error('Failed to get policy stats:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get policy stats'
      });
    }
  });

  // Install marketplace policy
  fastify.post('/admin/policies/marketplace/install', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['marketplacePolicyId', 'name', 'description', 'code', 'config'],
        properties: {
          marketplacePolicyId: { type: 'string' },
          name: { type: 'string', minLength: 1, maxLength: 255 },
          description: { type: 'string', maxLength: 1000 },
          code: { type: 'string', minLength: 1 },
          config: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { marketplacePolicyId, name, description, code, config } = request.body;
      const policyId = `policy_${crypto.randomBytes(8).toString('hex')}`;
      
      // Register policy with engine
      const result = fastify.policyEngine.registerPolicy(policyId, code, config);
      
      if (!result.success) {
        reply.code(400).send({
          error: 'Bad Request',
          message: 'Failed to install policy',
          details: result.error
        });
        return;
      }
      
      // Store policy metadata in database
      await fastify.db.query(`
        INSERT INTO policies (id, name, description, code, config, version, marketplace_id, created_by, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      `, [
        policyId,
        name,
        description,
        code,
        JSON.stringify(config),
        result.version,
        marketplacePolicyId,
        request.user.id || 'admin'
      ]);
      
      const policy = fastify.policyEngine.getPolicy(policyId);
      reply.code(201).send({
        ...policy,
        name,
        description
      });
      
    } catch (error) {
      fastify.log.error('Failed to install marketplace policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to install marketplace policy'
      });
    }
  });

  // Deploy policy to environment
  fastify.post('/admin/policies/:policyId/deploy', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['environment'],
        properties: {
          environment: { type: 'string', enum: ['development', 'staging', 'production'] }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      const { environment } = request.body;
      
      const policy = fastify.policyEngine.getPolicy(policyId);
      if (!policy) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Policy not found'
        });
        return;
      }
      
      // Create deployment record
      const deploymentResult = await fastify.db.query(`
        INSERT INTO policy_deployments (policy_id, version, environment, status, deployed_by, deployed_at, created_at)
        VALUES ($1, $2, $3, 'deployed', $4, NOW(), NOW())
        RETURNING id
      `, [policyId, policy.version, environment, request.user.id || 'admin']);
      
      const deploymentId = deploymentResult.rows[0].id;
      
      reply.send({
        success: true,
        deploymentId: deploymentId.toString(),
        message: `Policy deployed to ${environment} environment`
      });
      
    } catch (error) {
      fastify.log.error('Failed to deploy policy:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to deploy policy'
      });
    }
  });

  // Get policy deployments
  fastify.get('/admin/policies/:policyId/deployments', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const { policyId } = request.params;
      
      const deployments = await fastify.db.query(`
        SELECT id, environment, version, status, deployed_at, deployed_by, rollback_reason
        FROM policy_deployments 
        WHERE policy_id = $1 
        ORDER BY deployed_at DESC
      `, [policyId]);
      
      reply.send(deployments.rows.map(row => ({
        id: row.id.toString(),
        environment: row.environment,
        version: row.version,
        status: row.status,
        deployedAt: row.deployed_at,
        deployedBy: row.deployed_by,
        message: row.rollback_reason
      })));
      
    } catch (error) {
      fastify.log.error('Failed to get policy deployments:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get policy deployments'
      });
    }
  });

  // Rollback policy deployment
  fastify.post('/admin/policies/:policyId/deployments/:deploymentId/rollback', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        properties: {
          reason: { type: 'string', maxLength: 500 }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { policyId, deploymentId } = request.params;
      const { reason = 'Manual rollback' } = request.body;
      
      // Update deployment status
      await fastify.db.query(`
        UPDATE policy_deployments 
        SET status = 'rolled_back', rollback_reason = $1
        WHERE id = $2 AND policy_id = $3
      `, [reason, deploymentId, policyId]);
      
      reply.send({
        success: true,
        message: 'Policy deployment rolled back successfully'
      });
      
    } catch (error) {
      fastify.log.error('Failed to rollback policy deployment:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to rollback policy deployment'
      });
    }
  });

  // Get policy templates
  fastify.get('/admin/policies/templates', {
    preHandler: [fastify.authenticateAdmin]
  }, async (request, reply) => {
    try {
      const templates = await fastify.db.query(`
        SELECT id, name, description, category, code, config, tags
        FROM policy_templates 
        WHERE is_public = true
        ORDER BY category, name
      `);
      
      reply.send(templates.rows.map(row => ({
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        code: row.code,
        config: row.config,
        tags: row.tags
      })));
      
    } catch (error) {
      fastify.log.error('Failed to get policy templates:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to get policy templates'
      });
    }
  });

  // Create policy from template
  fastify.post('/admin/policies/templates/create', {
    preHandler: [fastify.authenticateAdmin],
    schema: {
      body: {
        type: 'object',
        required: ['templateId', 'name', 'description'],
        properties: {
          templateId: { type: 'string' },
          name: { type: 'string', minLength: 1, maxLength: 255 },
          description: { type: 'string', maxLength: 1000 },
          config: { type: 'object' }
        }
      }
    }
  }, async (request, reply) => {
    try {
      const { templateId, name, description, config: customConfig } = request.body;
      
      // Get template
      const templateResult = await fastify.db.query(`
        SELECT code, config FROM policy_templates WHERE id = $1
      `, [templateId]);
      
      if (templateResult.rows.length === 0) {
        reply.code(404).send({
          error: 'Not Found',
          message: 'Template not found'
        });
        return;
      }
      
      const template = templateResult.rows[0];
      const policyId = `policy_${crypto.randomBytes(8).toString('hex')}`;
      const finalConfig = { ...template.config, ...customConfig };
      
      // Register policy with engine
      const result = fastify.policyEngine.registerPolicy(policyId, template.code, finalConfig);
      
      if (!result.success) {
        reply.code(400).send({
          error: 'Bad Request',
          message: 'Failed to create policy from template',
          details: result.error
        });
        return;
      }
      
      // Store policy metadata in database
      await fastify.db.query(`
        INSERT INTO policies (id, name, description, code, config, version, created_by, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `, [
        policyId,
        name,
        description,
        template.code,
        JSON.stringify(finalConfig),
        result.version,
        request.user.id || 'admin'
      ]);
      
      const policy = fastify.policyEngine.getPolicy(policyId);
      reply.code(201).send({
        ...policy,
        name,
        description
      });
      
    } catch (error) {
      fastify.log.error('Failed to create policy from template:', error);
      reply.code(500).send({
        error: 'Internal Server Error',
        message: 'Failed to create policy from template'
      });
    }
  });
}

module.exports = policyRoutes;
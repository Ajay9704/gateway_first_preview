const fp = require('fastify-plugin');
const vm = require('vm');
const crypto = require('crypto');

async function policyEnginePlugin(fastify, options) {
  // Policy execution context and lifecycle management
  class PolicyEngine {
    constructor() {
      this.policies = new Map();
      this.policyVersions = new Map();
      this.executionStats = new Map();
      this.hooks = {
        onRequest: [],
        onResponse: [],
        onError: [],
        onTimeout: [],
        onConfig: []
      };
    }

    // Register a policy with lifecycle hooks
    registerPolicy(policyId, policyCode, config = {}) {
      try {
        // Validate policy code
        const validationResult = this.validatePolicyCode(policyCode);
        if (!validationResult.valid) {
          throw new Error(`Policy validation failed: ${validationResult.error}`);
        }

        // Create execution context
        const context = this.createExecutionContext(config);
        
        // Compile policy
        const compiledPolicy = this.compilePolicy(policyCode, context);
        
        // Store policy
        const policy = {
          id: policyId,
          code: policyCode,
          compiled: compiledPolicy,
          config,
          version: this.generateVersion(),
          createdAt: new Date(),
          executionCount: 0,
          errorCount: 0,
          avgExecutionTime: 0,
          status: 'active'
        };

        this.policies.set(policyId, policy);
        
        // Store version history
        if (!this.policyVersions.has(policyId)) {
          this.policyVersions.set(policyId, []);
        }
        this.policyVersions.get(policyId).push({
          version: policy.version,
          code: policyCode,
          config,
          createdAt: new Date()
        });

        // Register lifecycle hooks
        this.registerPolicyHooks(policy);

        fastify.log.info(`Policy ${policyId} registered successfully (version: ${policy.version})`);
        return { success: true, version: policy.version };

      } catch (error) {
        fastify.log.error(`Failed to register policy ${policyId}:`, error);
        throw error;
      }
    }

    // Validate policy code for security and syntax
    validatePolicyCode(code) {
      try {
        // Check for dangerous operations
        const dangerousPatterns = [
          /require\s*\(/,
          /import\s+/,
          /process\./,
          /global\./,
          /eval\s*\(/,
          /Function\s*\(/,
          /setTimeout/,
          /setInterval/,
          /fs\./,
          /child_process/,
          /net\./,
          /http\./,
          /https\./
        ];

        for (const pattern of dangerousPatterns) {
          if (pattern.test(code)) {
            return {
              valid: false,
              error: `Dangerous operation detected: ${pattern.source}`
            };
          }
        }

        // Try to parse the code
        try {
          new vm.Script(code);
        } catch (syntaxError) {
          return {
            valid: false,
            error: `Syntax error: ${syntaxError.message}`
          };
        }

        // Check for required exports
        if (!code.includes('module.exports') && !code.includes('exports.')) {
          return {
            valid: false,
            error: 'Policy must export a function'
          };
        }

        return { valid: true };

      } catch (error) {
        return {
          valid: false,
          error: `Validation error: ${error.message}`
        };
      }
    }

    // Create secure execution context for policies
    createExecutionContext(config) {
      return {
        // Safe utilities
        crypto: {
          randomUUID: crypto.randomUUID,
          createHash: crypto.createHash
        },
        
        // Configuration
        config,
        
        // Logging (sandboxed)
        log: {
          info: (msg) => fastify.log.info(`[Policy] ${msg}`),
          warn: (msg) => fastify.log.warn(`[Policy] ${msg}`),
          error: (msg) => fastify.log.error(`[Policy] ${msg}`)
        },
        
        // HTTP utilities
        Response: class PolicyResponse {
          constructor(body, options = {}) {
            this.body = body;
            this.status = options.status || 200;
            this.headers = options.headers || {};
          }
        },
        
        // Request utilities
        parseJSON: (str) => {
          try {
            return JSON.parse(str);
          } catch {
            return null;
          }
        },
        
        // Validation utilities
        validate: {
          email: (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
          url: (url) => {
            try {
              new URL(url);
              return true;
            } catch {
              return false;
            }
          },
          uuid: (uuid) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uuid)
        },
        
        // Date utilities
        Date,
        
        // Basic JavaScript objects
        Object,
        Array,
        String,
        Number,
        Boolean,
        JSON,
        Math,
        RegExp
      };
    }

    // Compile policy code in secure context
    compilePolicy(code, context) {
      try {
        // Create VM context
        const vmContext = vm.createContext(context);
        
        // Wrap code in module pattern
        const wrappedCode = `
          (function() {
            const module = { exports: {} };
            const exports = module.exports;
            
            ${code}
            
            return module.exports;
          })()
        `;

        // Compile and execute
        const script = new vm.Script(wrappedCode);
        const policyFunction = script.runInContext(vmContext, {
          timeout: 5000, // 5 second compilation timeout
          displayErrors: true
        });

        if (typeof policyFunction !== 'function') {
          throw new Error('Policy must export a function');
        }

        return policyFunction;

      } catch (error) {
        throw new Error(`Policy compilation failed: ${error.message}`);
      }
    }

    // Register policy lifecycle hooks
    registerPolicyHooks(policy) {
      // Determine which hooks this policy should register for
      // This could be based on policy metadata or code analysis
      const hooks = this.analyzePolicyHooks(policy.code);
      
      hooks.forEach(hookName => {
        if (this.hooks[hookName]) {
          this.hooks[hookName].push({
            policyId: policy.id,
            execute: policy.compiled,
            config: policy.config,
            priority: policy.config.priority || 100
          });
          
          // Sort by priority
          this.hooks[hookName].sort((a, b) => a.priority - b.priority);
        }
      });
    }

    // Analyze policy code to determine which hooks it should register for
    analyzePolicyHooks(code) {
      const hooks = [];
      
      // Simple pattern matching to determine hook types
      if (code.includes('request') || code.includes('onRequest')) {
        hooks.push('onRequest');
      }
      if (code.includes('response') || code.includes('onResponse')) {
        hooks.push('onResponse');
      }
      if (code.includes('error') || code.includes('onError')) {
        hooks.push('onError');
      }
      
      // Default to onRequest if no specific hooks detected
      if (hooks.length === 0) {
        hooks.push('onRequest');
      }
      
      return hooks;
    }

    // Execute policies for a specific hook
    async executeHook(hookName, context) {
      const hookPolicies = this.hooks[hookName] || [];
      const results = [];

      for (const policyHook of hookPolicies) {
        try {
          const startTime = Date.now();
          
          // Execute policy with timeout
          const result = await this.executePolicyWithTimeout(
            policyHook.execute,
            context,
            policyHook.config.timeout || 5000
          );
          
          const executionTime = Date.now() - startTime;
          
          // Update execution stats
          this.updateExecutionStats(policyHook.policyId, executionTime, true);
          
          results.push({
            policyId: policyHook.policyId,
            result,
            executionTime,
            success: true
          });

          // If policy returns a Response, stop execution chain
          if (result && result.constructor && result.constructor.name === 'PolicyResponse') {
            return {
              shouldStop: true,
              response: result,
              results
            };
          }

        } catch (error) {
          // Update error stats
          this.updateExecutionStats(policyHook.policyId, 0, false);
          
          fastify.log.error(`Policy ${policyHook.policyId} execution failed:`, error);
          
          results.push({
            policyId: policyHook.policyId,
            error: error.message,
            success: false
          });

          // Continue with next policy unless it's a critical error
          if (policyHook.config.critical) {
            return {
              shouldStop: true,
              error: error.message,
              results
            };
          }
        }
      }

      return {
        shouldStop: false,
        results
      };
    }

    // Execute policy with timeout protection
    async executePolicyWithTimeout(policyFunction, context, timeout) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error('Policy execution timeout'));
        }, timeout);

        try {
          const result = policyFunction(context.request, context.reply, context.options);
          
          // Handle both sync and async policies
          if (result && typeof result.then === 'function') {
            result
              .then(res => {
                clearTimeout(timer);
                resolve(res);
              })
              .catch(err => {
                clearTimeout(timer);
                reject(err);
              });
          } else {
            clearTimeout(timer);
            resolve(result);
          }
        } catch (error) {
          clearTimeout(timer);
          reject(error);
        }
      });
    }

    // Update execution statistics
    updateExecutionStats(policyId, executionTime, success) {
      const policy = this.policies.get(policyId);
      if (!policy) return;

      policy.executionCount++;
      
      if (success) {
        policy.avgExecutionTime = (
          (policy.avgExecutionTime * (policy.executionCount - 1)) + executionTime
        ) / policy.executionCount;
      } else {
        policy.errorCount++;
      }
    }

    // Generate version string
    generateVersion() {
      return `v${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    }

    // Get policy information
    getPolicy(policyId) {
      return this.policies.get(policyId);
    }

    // List all policies
    listPolicies() {
      return Array.from(this.policies.values()).map(policy => ({
        id: policy.id,
        version: policy.version,
        status: policy.status,
        createdAt: policy.createdAt,
        executionCount: policy.executionCount,
        errorCount: policy.errorCount,
        avgExecutionTime: policy.avgExecutionTime,
        config: policy.config
      }));
    }

    // Get policy versions
    getPolicyVersions(policyId) {
      return this.policyVersions.get(policyId) || [];
    }

    // Remove policy
    removePolicy(policyId) {
      const policy = this.policies.get(policyId);
      if (!policy) return false;

      // Remove from hooks
      Object.keys(this.hooks).forEach(hookName => {
        this.hooks[hookName] = this.hooks[hookName].filter(
          hook => hook.policyId !== policyId
        );
      });

      // Remove from policies
      this.policies.delete(policyId);
      
      fastify.log.info(`Policy ${policyId} removed`);
      return true;
    }

    // Update policy status
    updatePolicyStatus(policyId, status) {
      const policy = this.policies.get(policyId);
      if (!policy) return false;

      policy.status = status;
      
      // If deactivating, remove from hooks
      if (status === 'inactive') {
        Object.keys(this.hooks).forEach(hookName => {
          this.hooks[hookName] = this.hooks[hookName].filter(
            hook => hook.policyId !== policyId
          );
        });
      } else if (status === 'active') {
        // Re-register hooks
        this.registerPolicyHooks(policy);
      }

      return true;
    }
  }

  // Initialize policy engine
  const policyEngine = new PolicyEngine();

  // Decorate fastify with policy engine
  fastify.decorate('policyEngine', policyEngine);

  // Add request hook to execute policies
  fastify.addHook('onRequest', async (request, reply) => {
    const context = {
      request,
      reply,
      options: {
        timestamp: Date.now(),
        requestId: request.id || crypto.randomUUID()
      }
    };

    const result = await policyEngine.executeHook('onRequest', context);
    
    if (result.shouldStop) {
      if (result.response) {
        reply
          .code(result.response.status)
          .headers(result.response.headers)
          .send(result.response.body);
      } else if (result.error) {
        reply.code(500).send({
          error: 'Policy Execution Error',
          message: result.error
        });
      }
    }

    // Store execution results for debugging
    request.policyResults = result.results;
  });

  // Add response hook to execute policies
  fastify.addHook('onSend', async (request, reply, payload) => {
    const context = {
      request,
      reply,
      payload,
      options: {
        timestamp: Date.now(),
        requestId: request.id || crypto.randomUUID()
      }
    };

    const result = await policyEngine.executeHook('onResponse', context);
    
    if (result.shouldStop && result.response) {
      return result.response.body;
    }

    return payload;
  });

  // Add error hook to execute policies
  fastify.addHook('onError', async (request, reply, error) => {
    const context = {
      request,
      reply,
      error,
      options: {
        timestamp: Date.now(),
        requestId: request.id || crypto.randomUUID()
      }
    };

    await policyEngine.executeHook('onError', context);
  });

  fastify.log.info('Policy engine plugin registered successfully');
}

module.exports = fp(policyEnginePlugin);
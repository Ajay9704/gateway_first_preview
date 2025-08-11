const { build } = require('../helper.js');
const crypto = require('crypto');

describe('Load Testing Performance Tests', () => {
  let app;

  beforeAll(async () => {
    app = await build();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('High Concurrency Load Tests', () => {
    it('should handle 2000 concurrent requests efficiently', async () => {
      const testKeys = Array.from({ length: 50 }, (_, i) => 
        `gw_load_${i}_` + crypto.randomBytes(8).toString('hex')
      );

      // Mock API key lookup for load testing
      app.db.getApiKeyByHash = async (hash) => {
        const keyIndex = testKeys.findIndex(key => 
          crypto.createHash('sha256').update(key).digest('hex') === hash
        );
        
        if (keyIndex !== -1) {
          return {
            id: keyIndex + 1,
            user_id: keyIndex + 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 10000, // High limit for load testing
            permissions: ['read', 'write'],
            roles: ['user']
          };
        }
        return null;
      };

      // Optimized rate limiter for load testing
      const rateLimitCounters = new Map();
      app.rateLimit.checkRateLimit = async (key, limit) => {
        const current = rateLimitCounters.get(key) || 0;
        const newCount = current + 1;
        rateLimitCounters.set(key, newCount);
        
        return {
          allowed: newCount <= limit,
          current: newCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - newCount)
        };
      };

      const totalRequests = 2000;
      const requestsPerKey = Math.floor(totalRequests / testKeys.length);
      
      console.log(`Starting load test: ${totalRequests} requests across ${testKeys.length} keys`);
      
      const startTime = Date.now();
      const startMemory = process.memoryUsage();

      // Create all requests
      const allRequests = [];
      for (let i = 0; i < totalRequests; i++) {
        const keyIndex = i % testKeys.length;
        const key = testKeys[keyIndex];
        
        allRequests.push(
          app.inject({
            method: 'GET',
            url: '/test-auth',
            headers: { 'x-api-key': key }
          })
        );
      }

      // Execute all requests concurrently
      const responses = await Promise.all(allRequests);
      
      const endTime = Date.now();
      const endMemory = process.memoryUsage();
      
      const duration = endTime - startTime;
      const throughput = totalRequests / (duration / 1000);
      const memoryIncrease = endMemory.heapUsed - startMemory.heapUsed;

      // Performance assertions
      expect(duration).toBeLessThan(15000); // Should complete within 15 seconds
      expect(throughput).toBeGreaterThan(133); // At least 133 requests per second
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024); // Less than 50MB memory increase

      // Response validation
      const successfulResponses = responses.filter(r => r.statusCode === 200);
      const errorResponses = responses.filter(r => r.statusCode >= 400);
      
      expect(successfulResponses.length).toBeGreaterThan(totalRequests * 0.95); // At least 95% success
      expect(errorResponses.length).toBeLessThan(totalRequests * 0.05); // Less than 5% errors

      // Verify rate limiting worked correctly
      expect(rateLimitCounters.size).toBe(testKeys.length);

      console.log(`Load test results:`);
      console.log(`  Duration: ${duration}ms`);
      console.log(`  Throughput: ${throughput.toFixed(2)} req/s`);
      console.log(`  Success rate: ${(successfulResponses.length / totalRequests * 100).toFixed(2)}%`);
      console.log(`  Memory increase: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  Average latency: ${(duration / totalRequests).toFixed(2)}ms per request`);
    });

    it('should maintain performance under sustained load', async () => {
      const testKey = 'gw_sustained_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');

      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 50000, // Very high limit
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      let requestCount = 0;
      app.rateLimit.checkRateLimit = async (key, limit) => {
        requestCount++;
        return {
          allowed: requestCount <= limit,
          current: requestCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - requestCount)
        };
      };

      const batchSize = 100;
      const numBatches = 10;
      const delayBetweenBatches = 100; // 100ms delay
      
      const batchResults = [];
      
      console.log(`Starting sustained load test: ${numBatches} batches of ${batchSize} requests`);

      for (let batch = 0; batch < numBatches; batch++) {
        const batchStartTime = Date.now();
        
        const batchRequests = Array.from({ length: batchSize }, () =>
          app.inject({
            method: 'GET',
            url: '/test-auth',
            headers: { 'x-api-key': testKey }
          })
        );

        const batchResponses = await Promise.all(batchRequests);
        const batchEndTime = Date.now();
        
        const batchDuration = batchEndTime - batchStartTime;
        const batchThroughput = batchSize / (batchDuration / 1000);
        const batchSuccessRate = batchResponses.filter(r => r.statusCode === 200).length / batchSize;

        batchResults.push({
          batch: batch + 1,
          duration: batchDuration,
          throughput: batchThroughput,
          successRate: batchSuccessRate
        });

        // Small delay between batches
        if (batch < numBatches - 1) {
          await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
        }
      }

      // Analyze sustained performance
      const avgThroughput = batchResults.reduce((sum, r) => sum + r.throughput, 0) / batchResults.length;
      const minThroughput = Math.min(...batchResults.map(r => r.throughput));
      const maxThroughput = Math.max(...batchResults.map(r => r.throughput));
      const avgSuccessRate = batchResults.reduce((sum, r) => sum + r.successRate, 0) / batchResults.length;

      // Performance should be consistent across batches
      expect(avgThroughput).toBeGreaterThan(200); // Average throughput > 200 req/s
      expect(minThroughput).toBeGreaterThan(avgThroughput * 0.8); // Min throughput within 20% of average
      expect(avgSuccessRate).toBeGreaterThan(0.99); // 99%+ success rate

      // Throughput should not degrade significantly over time
      const firstHalfAvg = batchResults.slice(0, 5).reduce((sum, r) => sum + r.throughput, 0) / 5;
      const secondHalfAvg = batchResults.slice(5).reduce((sum, r) => sum + r.throughput, 0) / 5;
      const degradation = (firstHalfAvg - secondHalfAvg) / firstHalfAvg;
      
      expect(degradation).toBeLessThan(0.1); // Less than 10% degradation

      console.log(`Sustained load test results:`);
      console.log(`  Average throughput: ${avgThroughput.toFixed(2)} req/s`);
      console.log(`  Throughput range: ${minThroughput.toFixed(2)} - ${maxThroughput.toFixed(2)} req/s`);
      console.log(`  Average success rate: ${(avgSuccessRate * 100).toFixed(2)}%`);
      console.log(`  Performance degradation: ${(degradation * 100).toFixed(2)}%`);
    });

    it('should handle mixed workload patterns efficiently', async () => {
      // Create different types of API keys for mixed workload
      const adminKey = 'gw_admin_' + crypto.randomBytes(8).toString('hex');
      const userKeys = Array.from({ length: 20 }, (_, i) => 
        `gw_user_${i}_` + crypto.randomBytes(8).toString('hex')
      );
      const heavyUserKeys = Array.from({ length: 5 }, (_, i) => 
        `gw_heavy_${i}_` + crypto.randomBytes(8).toString('hex')
      );

      const allKeys = [adminKey, ...userKeys, ...heavyUserKeys];

      app.db.getApiKeyByHash = async (hash) => {
        const keyIndex = allKeys.findIndex(key => 
          crypto.createHash('sha256').update(key).digest('hex') === hash
        );
        
        if (keyIndex !== -1) {
          let rateLimit, permissions, roles;
          
          if (keyIndex === 0) { // Admin key
            rateLimit = 10000;
            permissions = ['admin', 'read', 'write', 'delete'];
            roles = ['admin'];
          } else if (keyIndex <= 20) { // Regular user keys
            rateLimit = 1000;
            permissions = ['read', 'write'];
            roles = ['user'];
          } else { // Heavy user keys
            rateLimit = 5000;
            permissions = ['read', 'write'];
            roles = ['power_user'];
          }
          
          return {
            id: keyIndex + 1,
            user_id: keyIndex + 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: rateLimit,
            permissions: permissions,
            roles: roles
          };
        }
        return null;
      };

      // Track requests per key type
      const requestCounters = new Map();
      app.rateLimit.checkRateLimit = async (key, limit) => {
        const current = requestCounters.get(key) || 0;
        const newCount = current + 1;
        requestCounters.set(key, newCount);
        
        return {
          allowed: newCount <= limit,
          current: newCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - newCount)
        };
      };

      // Create mixed workload
      const workloadPatterns = [
        // Admin requests (high complexity, low frequency)
        ...Array.from({ length: 50 }, () => ({
          key: adminKey,
          endpoint: '/api/v1/admin/analytics',
          complexity: 'high'
        })),
        
        // Regular user requests (medium complexity, medium frequency)
        ...Array.from({ length: 400 }, (_, i) => ({
          key: userKeys[i % userKeys.length],
          endpoint: '/api/v1/users',
          complexity: 'medium'
        })),
        
        // Heavy user requests (low complexity, high frequency)
        ...Array.from({ length: 300 }, (_, i) => ({
          key: heavyUserKeys[i % heavyUserKeys.length],
          endpoint: '/test-auth',
          complexity: 'low'
        }))
      ];

      // Shuffle workload to simulate realistic mixed patterns
      for (let i = workloadPatterns.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [workloadPatterns[i], workloadPatterns[j]] = [workloadPatterns[j], workloadPatterns[i]];
      }

      console.log(`Starting mixed workload test: ${workloadPatterns.length} requests`);
      
      const startTime = Date.now();

      // Execute mixed workload
      const requests = workloadPatterns.map(pattern =>
        app.inject({
          method: 'GET',
          url: pattern.endpoint,
          headers: { 'x-api-key': pattern.key }
        })
      );

      const responses = await Promise.all(requests);
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      const throughput = workloadPatterns.length / (duration / 1000);

      // Analyze results by key type
      const adminResponses = responses.slice(0, 50);
      const userResponses = responses.slice(50, 450);
      const heavyUserResponses = responses.slice(450);

      const adminSuccessRate = adminResponses.filter(r => r.statusCode === 200).length / adminResponses.length;
      const userSuccessRate = userResponses.filter(r => r.statusCode === 200).length / userResponses.length;
      const heavyUserSuccessRate = heavyUserResponses.filter(r => r.statusCode === 200).length / heavyUserResponses.length;

      // Performance assertions
      expect(duration).toBeLessThan(10000); // Complete within 10 seconds
      expect(throughput).toBeGreaterThan(75); // At least 75 req/s overall
      
      // All user types should have high success rates
      expect(adminSuccessRate).toBeGreaterThan(0.95);
      expect(userSuccessRate).toBeGreaterThan(0.95);
      expect(heavyUserSuccessRate).toBeGreaterThan(0.95);

      // Verify rate limiting worked for each key type
      expect(requestCounters.size).toBe(allKeys.length);

      console.log(`Mixed workload test results:`);
      console.log(`  Duration: ${duration}ms`);
      console.log(`  Overall throughput: ${throughput.toFixed(2)} req/s`);
      console.log(`  Admin success rate: ${(adminSuccessRate * 100).toFixed(2)}%`);
      console.log(`  User success rate: ${(userSuccessRate * 100).toFixed(2)}%`);
      console.log(`  Heavy user success rate: ${(heavyUserSuccessRate * 100).toFixed(2)}%`);
    });
  });

  describe('Database Load Testing', () => {
    it('should handle high-volume database operations', async () => {
      const testKey = 'gw_db_load_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');

      // Mock database operations with realistic delays
      let dbQueryCount = 0;
      const originalQuery = app.db.query;
      
      app.db.query = async (query, params) => {
        dbQueryCount++;
        
        // Simulate database latency
        await new Promise(resolve => setTimeout(resolve, Math.random() * 5));
        
        // Mock different query types
        if (query.includes('SELECT * FROM api_keys')) {
          return {
            rows: [{
              id: 1,
              user_id: 1,
              tenant_id: 1,
              is_active: true,
              rate_limit: 1000,
              permissions: JSON.stringify(['read']),
              roles: JSON.stringify(['user'])
            }]
          };
        }
        
        if (query.includes('INSERT INTO request_logs')) {
          return { rows: [{ id: dbQueryCount }] };
        }
        
        return originalQuery.call(app.db, query, params);
      };

      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 10000,
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      const numRequests = 500;
      console.log(`Starting database load test: ${numRequests} requests`);
      
      const startTime = Date.now();

      const requests = Array.from({ length: numRequests }, () =>
        app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        })
      );

      const responses = await Promise.all(requests);
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      const throughput = numRequests / (duration / 1000);
      const avgDbLatency = duration / dbQueryCount;

      // Performance assertions
      expect(duration).toBeLessThan(15000); // Complete within 15 seconds
      expect(throughput).toBeGreaterThan(33); // At least 33 req/s
      expect(avgDbLatency).toBeLessThan(50); // Average DB query under 50ms
      
      const successfulResponses = responses.filter(r => r.statusCode === 200);
      expect(successfulResponses.length).toBe(numRequests);

      console.log(`Database load test results:`);
      console.log(`  Duration: ${duration}ms`);
      console.log(`  Throughput: ${throughput.toFixed(2)} req/s`);
      console.log(`  DB queries: ${dbQueryCount}`);
      console.log(`  Avg DB latency: ${avgDbLatency.toFixed(2)}ms`);

      // Restore original query function
      app.db.query = originalQuery;
    });

    it('should handle connection pool exhaustion gracefully', async () => {
      const testKey = 'gw_pool_test_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');

      // Simulate limited connection pool
      let activeConnections = 0;
      const maxConnections = 10;
      const connectionQueue = [];

      const originalQuery = app.db.query;
      app.db.query = async (query, params) => {
        // Simulate connection pool management
        if (activeConnections >= maxConnections) {
          // Queue the request
          await new Promise(resolve => {
            connectionQueue.push(resolve);
          });
        }

        activeConnections++;
        
        try {
          // Simulate query execution time
          await new Promise(resolve => setTimeout(resolve, 10 + Math.random() * 20));
          return originalQuery.call(app.db, query, params);
        } finally {
          activeConnections--;
          
          // Process queued requests
          if (connectionQueue.length > 0) {
            const nextResolve = connectionQueue.shift();
            nextResolve();
          }
        }
      };

      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 1000,
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      const numRequests = 100;
      console.log(`Starting connection pool test: ${numRequests} requests, ${maxConnections} max connections`);
      
      const startTime = Date.now();

      const requests = Array.from({ length: numRequests }, () =>
        app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        })
      );

      const responses = await Promise.all(requests);
      const endTime = Date.now();
      
      const duration = endTime - startTime;
      const throughput = numRequests / (duration / 1000);

      // Should handle all requests despite connection limits
      const successfulResponses = responses.filter(r => r.statusCode === 200);
      expect(successfulResponses.length).toBe(numRequests);
      
      // Should complete within reasonable time despite queuing
      expect(duration).toBeLessThan(20000); // 20 seconds max
      expect(throughput).toBeGreaterThan(5); // At least 5 req/s

      console.log(`Connection pool test results:`);
      console.log(`  Duration: ${duration}ms`);
      console.log(`  Throughput: ${throughput.toFixed(2)} req/s`);
      console.log(`  Max concurrent connections: ${maxConnections}`);
      console.log(`  All requests completed successfully`);

      // Restore original query function
      app.db.query = originalQuery;
    });
  });

  describe('Memory and Resource Management', () => {
    it('should maintain stable memory usage under load', async () => {
      const testKeys = Array.from({ length: 100 }, (_, i) => 
        `gw_memory_${i}_` + crypto.randomBytes(8).toString('hex')
      );

      app.db.getApiKeyByHash = async (hash) => {
        const keyIndex = testKeys.findIndex(key => 
          crypto.createHash('sha256').update(key).digest('hex') === hash
        );
        
        if (keyIndex !== -1) {
          return {
            id: keyIndex + 1,
            user_id: keyIndex + 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 1000,
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      const rateLimitData = new Map();
      app.rateLimit.checkRateLimit = async (key, limit) => {
        const data = rateLimitData.get(key) || { count: 0 };
        data.count += 1;
        rateLimitData.set(key, data);
        
        return {
          allowed: data.count <= limit,
          current: data.count,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - data.count)
        };
      };

      const memorySnapshots = [];
      const numRounds = 5;
      const requestsPerRound = 200;

      console.log(`Starting memory stability test: ${numRounds} rounds of ${requestsPerRound} requests`);

      for (let round = 0; round < numRounds; round++) {
        const beforeMemory = process.memoryUsage();
        
        const requests = Array.from({ length: requestsPerRound }, (_, i) => {
          const keyIndex = i % testKeys.length;
          return app.inject({
            method: 'GET',
            url: '/test-auth',
            headers: { 'x-api-key': testKeys[keyIndex] }
          });
        });

        await Promise.all(requests);
        
        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }
        
        const afterMemory = process.memoryUsage();
        
        memorySnapshots.push({
          round: round + 1,
          heapUsed: afterMemory.heapUsed,
          heapTotal: afterMemory.heapTotal,
          external: afterMemory.external,
          increase: afterMemory.heapUsed - beforeMemory.heapUsed
        });

        // Small delay between rounds
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Analyze memory stability
      const avgIncrease = memorySnapshots.reduce((sum, s) => sum + s.increase, 0) / memorySnapshots.length;
      const maxIncrease = Math.max(...memorySnapshots.map(s => s.increase));
      const finalHeap = memorySnapshots[memorySnapshots.length - 1].heapUsed;
      const initialHeap = memorySnapshots[0].heapUsed;
      const totalIncrease = finalHeap - initialHeap;

      // Memory should remain stable
      expect(avgIncrease).toBeLessThan(1024 * 1024); // Less than 1MB average increase per round
      expect(maxIncrease).toBeLessThan(5 * 1024 * 1024); // Less than 5MB max increase per round
      expect(totalIncrease).toBeLessThan(10 * 1024 * 1024); // Less than 10MB total increase

      console.log(`Memory stability test results:`);
      console.log(`  Average memory increase per round: ${(avgIncrease / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  Maximum memory increase per round: ${(maxIncrease / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  Total memory increase: ${(totalIncrease / 1024 / 1024).toFixed(2)}MB`);
      console.log(`  Final heap size: ${(finalHeap / 1024 / 1024).toFixed(2)}MB`);
    });
  });
});
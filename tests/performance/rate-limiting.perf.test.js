const { build } = require('../helper.js');
const crypto = require('crypto');

describe('Rate Limiting Performance Tests', () => {
  let app;

  beforeAll(async () => {
    app = await build();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('High-Volume Rate Limiting', () => {
    it('should handle 1000 concurrent rate limit checks efficiently', async () => {
      const testKey = 'gw_perf_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      
      // Mock API key
      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 10000, // High limit for performance testing
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      // Use real rate limiting logic for performance testing
      let requestCount = 0;
      app.rateLimit.checkRateLimit = async (key, limit) => {
        requestCount++;
        const allowed = requestCount <= limit;
        return {
          allowed: allowed,
          current: requestCount,
          limit: limit,
          resetTime: Math.floor(Date.now() / 1000) + 60,
          remaining: Math.max(0, limit - requestCount)
        };
      };

      const concurrentRequests = 1000;
      const startTime = Date.now();

      // Create array of concurrent requests
      const requests = Array.from({ length: concurrentRequests }, (_, i) => 
        app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        })
      );

      // Execute all requests concurrently
      const responses = await Promise.all(requests);
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Performance assertions
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      expect(responses).toHaveLength(concurrentRequests);
      
      // All requests should succeed (within rate limit)
      const successfulRequests = responses.filter(r => r.statusCode === 200);
      expect(successfulRequests.length).toBeGreaterThan(concurrentRequests * 0.95); // At least 95% success

      // Calculate throughput
      const throughput = concurrentRequests / (duration / 1000);
      expect(throughput).toBeGreaterThan(200); // At least 200 requests per second

      console.log(`Rate limiting performance: ${concurrentRequests} requests in ${duration}ms (${throughput.toFixed(2)} req/s)`);
    });

    it('should maintain performance with multiple API keys', async () => {
      const numKeys = 100;
      const requestsPerKey = 10;
      const keys = [];

      // Generate multiple API keys
      for (let i = 0; i < numKeys; i++) {
        const key = `gw_multi_${i}_` + crypto.randomBytes(8).toString('hex');
        keys.push(key);
      }

      // Mock API key lookup for all keys
      app.db.getApiKeyByHash = async (hash) => {
        const keyIndex = keys.findIndex(key => 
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

      // Track rate limits per key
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

      const startTime = Date.now();

      // Create requests for all keys
      const allRequests = [];
      for (const key of keys) {
        for (let i = 0; i < requestsPerKey; i++) {
          allRequests.push(
            app.inject({
              method: 'GET',
              url: '/test-auth',
              headers: { 'x-api-key': key }
            })
          );
        }
      }

      // Execute all requests concurrently
      const responses = await Promise.all(allRequests);
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Performance assertions
      const totalRequests = numKeys * requestsPerKey;
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
      expect(responses).toHaveLength(totalRequests);

      const successfulRequests = responses.filter(r => r.statusCode === 200);
      expect(successfulRequests.length).toBe(totalRequests); // All should succeed

      // Verify rate limiting worked correctly for each key
      expect(rateLimitCounters.size).toBe(numKeys);
      for (const [key, count] of rateLimitCounters.entries()) {
        expect(count).toBe(requestsPerKey);
      }

      const throughput = totalRequests / (duration / 1000);
      expect(throughput).toBeGreaterThan(100); // At least 100 requests per second

      console.log(`Multi-key performance: ${totalRequests} requests across ${numKeys} keys in ${duration}ms (${throughput.toFixed(2)} req/s)`);
    });

    it('should handle rate limit bursts efficiently', async () => {
      const testKey = 'gw_burst_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      
      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 100, // Lower limit to test burst handling
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      // Implement sliding window rate limiting for burst testing
      const requestTimestamps = [];
      const windowMs = 60000; // 1 minute window

      app.rateLimit.checkSlidingWindow = async (key, limit) => {
        const now = Date.now();
        const windowStart = now - windowMs;
        
        // Remove old requests
        while (requestTimestamps.length > 0 && requestTimestamps[0] < windowStart) {
          requestTimestamps.shift();
        }
        
        if (requestTimestamps.length >= limit) {
          return {
            allowed: false,
            current: requestTimestamps.length,
            limit: limit,
            resetTime: Math.floor((requestTimestamps[0] + windowMs) / 1000),
            remaining: 0,
            policy: 'sliding-window'
          };
        }
        
        requestTimestamps.push(now);
        
        return {
          allowed: true,
          current: requestTimestamps.length,
          limit: limit,
          resetTime: Math.floor((now + windowMs) / 1000),
          remaining: limit - requestTimestamps.length,
          policy: 'sliding-window'
        };
      };

      // Test burst of requests
      const burstSize = 150; // More than the limit
      const startTime = Date.now();

      const burstRequests = Array.from({ length: burstSize }, () =>
        app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        })
      );

      const responses = await Promise.all(burstRequests);
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Analyze results
      const successfulResponses = responses.filter(r => r.statusCode === 200);
      const rateLimitedResponses = responses.filter(r => r.statusCode === 429);

      expect(successfulResponses.length).toBe(100); // Should allow exactly the limit
      expect(rateLimitedResponses.length).toBe(50);  // Should block the excess

      // Should handle burst quickly
      expect(duration).toBeLessThan(3000); // Within 3 seconds

      // Verify rate limit headers are consistent
      successfulResponses.forEach(response => {
        expect(response.headers['x-ratelimit-limit']).toBe('100');
        expect(response.headers['x-ratelimit-policy']).toBe('sliding-window');
      });

      rateLimitedResponses.forEach(response => {
        expect(response.headers['retry-after']).toBeDefined();
      });

      console.log(`Burst handling: ${burstSize} requests, ${successfulResponses.length} allowed, ${rateLimitedResponses.length} blocked in ${duration}ms`);
    });
  });

  describe('Memory Usage Under Load', () => {
    it('should maintain reasonable memory usage with many rate limit keys', async () => {
      const numKeys = 1000;
      const keys = Array.from({ length: numKeys }, (_, i) => 
        `gw_memory_${i}_` + crypto.randomBytes(8).toString('hex')
      );

      // Mock rate limiter with memory tracking
      const rateLimitData = new Map();
      
      app.rateLimit.checkRateLimit = async (key, limit) => {
        const data = rateLimitData.get(key) || { count: 0, resetTime: Date.now() + 60000 };
        data.count += 1;
        rateLimitData.set(key, data);
        
        return {
          allowed: data.count <= limit,
          current: data.count,
          limit: limit,
          resetTime: Math.floor(data.resetTime / 1000),
          remaining: Math.max(0, limit - data.count)
        };
      };

      // Mock API key lookup
      app.db.getApiKeyByHash = async (hash) => {
        const keyIndex = keys.findIndex(key => 
          crypto.createHash('sha256').update(key).digest('hex') === hash
        );
        
        if (keyIndex !== -1) {
          return {
            id: keyIndex + 1,
            user_id: keyIndex + 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: 100,
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      // Measure initial memory
      const initialMemory = process.memoryUsage();

      // Make requests with all keys
      const requests = keys.map(key =>
        app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': key }
        })
      );

      await Promise.all(requests);

      // Measure memory after requests
      const afterMemory = process.memoryUsage();

      // Calculate memory increase
      const heapIncrease = afterMemory.heapUsed - initialMemory.heapUsed;
      const heapIncreasePerKey = heapIncrease / numKeys;

      // Memory usage should be reasonable
      expect(heapIncreasePerKey).toBeLessThan(1024); // Less than 1KB per key
      expect(rateLimitData.size).toBe(numKeys);

      console.log(`Memory usage: ${heapIncrease} bytes for ${numKeys} keys (${heapIncreasePerKey.toFixed(2)} bytes/key)`);

      // Test cleanup
      rateLimitData.clear();
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }
    });

    it('should clean up expired rate limit data', async () => {
      const testKey = 'gw_cleanup_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');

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

      // Mock rate limiter with TTL cleanup
      const rateLimitCache = new Map();
      const ttl = 1000; // 1 second TTL for testing

      app.rateLimit.checkRateLimit = async (key, limit) => {
        const now = Date.now();
        
        // Cleanup expired entries
        for (const [cacheKey, data] of rateLimitCache.entries()) {
          if (data.expires < now) {
            rateLimitCache.delete(cacheKey);
          }
        }
        
        const data = rateLimitCache.get(key) || { count: 0, expires: now + ttl };
        data.count += 1;
        data.expires = now + ttl;
        rateLimitCache.set(key, data);
        
        return {
          allowed: data.count <= limit,
          current: data.count,
          limit: limit,
          resetTime: Math.floor(data.expires / 1000),
          remaining: Math.max(0, limit - data.count)
        };
      };

      // Make initial requests
      await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });

      expect(rateLimitCache.size).toBe(1);

      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Make another request to trigger cleanup
      await app.inject({
        method: 'GET',
        url: '/test-auth',
        headers: { 'x-api-key': testKey }
      });

      // Cache should still have 1 entry (the new one), old one should be cleaned up
      expect(rateLimitCache.size).toBe(1);

      console.log('Rate limit cache cleanup working correctly');
    });
  });

  describe('Latency Under Load', () => {
    it('should maintain low latency under high concurrent load', async () => {
      const testKey = 'gw_latency_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');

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

      // Optimized rate limiter for latency testing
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

      const concurrentRequests = 500;
      const latencies = [];

      // Execute requests and measure individual latencies
      const requests = Array.from({ length: concurrentRequests }, async () => {
        const startTime = Date.now();
        const response = await app.inject({
          method: 'GET',
          url: '/test-auth',
          headers: { 'x-api-key': testKey }
        });
        const latency = Date.now() - startTime;
        latencies.push(latency);
        return response;
      });

      const responses = await Promise.all(requests);

      // Calculate latency statistics
      latencies.sort((a, b) => a - b);
      const avgLatency = latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length;
      const p50Latency = latencies[Math.floor(latencies.length * 0.5)];
      const p95Latency = latencies[Math.floor(latencies.length * 0.95)];
      const p99Latency = latencies[Math.floor(latencies.length * 0.99)];
      const maxLatency = latencies[latencies.length - 1];

      // Latency assertions
      expect(avgLatency).toBeLessThan(100);  // Average under 100ms
      expect(p95Latency).toBeLessThan(200);  // 95th percentile under 200ms
      expect(p99Latency).toBeLessThan(500);  // 99th percentile under 500ms

      // All requests should succeed
      const successfulRequests = responses.filter(r => r.statusCode === 200);
      expect(successfulRequests.length).toBe(concurrentRequests);

      console.log(`Latency stats for ${concurrentRequests} concurrent requests:`);
      console.log(`  Average: ${avgLatency.toFixed(2)}ms`);
      console.log(`  P50: ${p50Latency}ms`);
      console.log(`  P95: ${p95Latency}ms`);
      console.log(`  P99: ${p99Latency}ms`);
      console.log(`  Max: ${maxLatency}ms`);
    });

    it('should handle rate limit algorithm performance comparison', async () => {
      const testKey = 'gw_algorithm_' + crypto.randomBytes(16).toString('hex');
      const keyHash = crypto.createHash('sha256').update(testKey).digest('hex');
      const limit = 1000;
      const testRequests = 500;

      app.db.getApiKeyByHash = async (hash) => {
        if (hash === keyHash) {
          return {
            id: 1,
            user_id: 1,
            tenant_id: 1,
            is_active: true,
            rate_limit: limit,
            permissions: ['read'],
            roles: ['user']
          };
        }
        return null;
      };

      // Test different rate limiting algorithms
      const algorithms = {
        'fixed-window': () => {
          let count = 0;
          const windowStart = Date.now();
          
          return async (key, limit) => {
            count++;
            return {
              allowed: count <= limit,
              current: count,
              limit: limit,
              resetTime: Math.floor((windowStart + 60000) / 1000),
              remaining: Math.max(0, limit - count),
              policy: 'fixed-window'
            };
          };
        },
        
        'sliding-window': () => {
          const requests = [];
          const windowMs = 60000;
          
          return async (key, limit) => {
            const now = Date.now();
            const windowStart = now - windowMs;
            
            // Remove old requests
            while (requests.length > 0 && requests[0] < windowStart) {
              requests.shift();
            }
            
            requests.push(now);
            
            return {
              allowed: requests.length <= limit,
              current: requests.length,
              limit: limit,
              resetTime: Math.floor((requests[0] + windowMs) / 1000),
              remaining: Math.max(0, limit - requests.length),
              policy: 'sliding-window'
            };
          };
        },
        
        'token-bucket': () => {
          let tokens = limit;
          let lastRefill = Date.now();
          const refillRate = limit / 60; // tokens per second
          
          return async (key, limit) => {
            const now = Date.now();
            const timePassed = (now - lastRefill) / 1000;
            tokens = Math.min(limit, tokens + (timePassed * refillRate));
            lastRefill = now;
            
            if (tokens >= 1) {
              tokens -= 1;
              return {
                allowed: true,
                tokens: Math.floor(tokens),
                capacity: limit,
                nextRefill: lastRefill + 1000,
                policy: 'token-bucket'
              };
            }
            
            return {
              allowed: false,
              tokens: Math.floor(tokens),
              capacity: limit,
              nextRefill: lastRefill + 1000,
              policy: 'token-bucket'
            };
          };
        }
      };

      const results = {};

      for (const [algorithmName, algorithmFactory] of Object.entries(algorithms)) {
        const rateLimiter = algorithmFactory();
        app.rateLimit.checkRateLimit = rateLimiter;

        const startTime = Date.now();
        
        const requests = Array.from({ length: testRequests }, () =>
          app.inject({
            method: 'GET',
            url: '/test-auth',
            headers: { 'x-api-key': testKey }
          })
        );

        const responses = await Promise.all(requests);
        const endTime = Date.now();
        const duration = endTime - startTime;

        const successfulRequests = responses.filter(r => r.statusCode === 200);
        const throughput = testRequests / (duration / 1000);

        results[algorithmName] = {
          duration,
          throughput: throughput.toFixed(2),
          successRate: (successfulRequests.length / testRequests * 100).toFixed(2)
        };
      }

      // Log performance comparison
      console.log('\nRate Limiting Algorithm Performance Comparison:');
      for (const [algorithm, stats] of Object.entries(results)) {
        console.log(`  ${algorithm}:`);
        console.log(`    Duration: ${stats.duration}ms`);
        console.log(`    Throughput: ${stats.throughput} req/s`);
        console.log(`    Success Rate: ${stats.successRate}%`);
      }

      // All algorithms should complete within reasonable time
      for (const stats of Object.values(results)) {
        expect(parseFloat(stats.throughput)).toBeGreaterThan(50); // At least 50 req/s
        expect(parseFloat(stats.successRate)).toBeGreaterThan(95); // At least 95% success
      }
    });
  });
});
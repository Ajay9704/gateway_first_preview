// Global test setup for Vitest
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/test_gateway';
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6379/1';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_testing';
process.env.WEBHOOK_SECRET = 'test-webhook-secret';

// Global test database setup
let testDbInitialized = false;

// Note: beforeAll, afterAll, etc. are available globally in Vitest
global.beforeAll = global.beforeAll || (() => {});
global.afterAll = global.afterAll || (() => {});
global.beforeEach = global.beforeEach || (() => {});
global.afterEach = global.afterEach || (() => {});

// Jest global setup - these functions are available globally
if (typeof global !== 'undefined') {
  // Set up beforeAll hook if available
  if (typeof beforeAll !== 'undefined') {
    beforeAll(async () => {
      // Initialize test database if not already done
      if (!testDbInitialized) {
        try {
          // Skip database setup for unit tests, use mocks instead
          console.log('Using mock database for testing');
          testDbInitialized = true;
        } catch (error) {
          console.warn('Test database setup failed, using mocks:', error.message);
        }
      }
    });

    afterAll(async () => {
      // Cleanup after all tests
      console.log('Test suite cleanup complete');
    });
  }
}

// Global error handler for unhandled rejections in tests
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Increase timeout for CI environments
if (process.env.CI) {
  // Extend timeouts in CI
  const originalTimeout = setTimeout;
  global.setTimeout = (fn, delay, ...args) => {
    return originalTimeout(fn, Math.max(delay * 2, 1000), ...args);
  };
}
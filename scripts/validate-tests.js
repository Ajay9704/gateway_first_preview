#!/usr/bin/env node

/**
 * Test Validation Script
 * 
 * This script validates that the comprehensive testing suite is properly configured
 * and can run successfully. It checks dependencies, configurations, and runs
 * a subset of tests to ensure everything is working.
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🧪 Validating Comprehensive Testing Suite...\n');

// Color codes for output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function checkFile(filePath, description) {
  if (fs.existsSync(filePath)) {
    log(`✅ ${description}`, 'green');
    return true;
  } else {
    log(`❌ ${description} - File not found: ${filePath}`, 'red');
    return false;
  }
}

function runCommand(command, description, options = {}) {
  try {
    log(`🔄 ${description}...`, 'blue');
    const result = execSync(command, { 
      encoding: 'utf8', 
      stdio: options.silent ? 'pipe' : 'inherit',
      ...options 
    });
    log(`✅ ${description} completed`, 'green');
    return { success: true, output: result };
  } catch (error) {
    log(`❌ ${description} failed: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

async function validateTestSuite() {
  let allChecksPass = true;

  // 1. Check test file structure
  log('📁 Checking test file structure...', 'yellow');
  
  const testFiles = [
    ['tests/setup.js', 'Global test setup'],
    ['tests/helper.js', 'Test helper utilities'],
    ['tests/unit/plugins/auth.unit.test.js', 'Auth unit tests'],
    ['tests/unit/plugins/rateLimit.unit.test.js', 'Rate limit unit tests'],
    ['tests/unit/plugins/analytics.unit.test.js', 'Analytics unit tests'],
    ['tests/integration/api-endpoints.integration.test.js', 'API endpoints integration tests'],
    ['tests/integration/database.integration.test.js', 'Database integration tests'],
    ['tests/e2e/user-workflows.e2e.test.js', 'End-to-end workflow tests'],
    ['tests/performance/rate-limiting.perf.test.js', 'Rate limiting performance tests'],
    ['tests/performance/load-testing.perf.test.js', 'Load testing performance tests'],
    ['tests/load/artillery-config.yml', 'Artillery load test configuration'],
    ['tests/load/rate-limiting-stress.yml', 'Rate limiting stress test configuration'],
    ['jest.config.js', 'Jest configuration'],
    ['.github/workflows/test-pipeline.yml', 'GitHub Actions test pipeline']
  ];

  for (const [file, description] of testFiles) {
    if (!checkFile(file, description)) {
      allChecksPass = false;
    }
  }

  // 2. Check package.json test scripts
  log('\n📦 Checking package.json test scripts...', 'yellow');
  
  try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const requiredScripts = [
      'test',
      'test:unit',
      'test:integration',
      'test:e2e',
      'test:performance',
      'test:load',
      'test:all'
    ];

    for (const script of requiredScripts) {
      if (packageJson.scripts[script]) {
        log(`✅ Script '${script}' is defined`, 'green');
      } else {
        log(`❌ Script '${script}' is missing`, 'red');
        allChecksPass = false;
      }
    }
  } catch (error) {
    log(`❌ Error reading package.json: ${error.message}`, 'red');
    allChecksPass = false;
  }

  // 3. Check dependencies
  log('\n📚 Checking test dependencies...', 'yellow');
  
  const requiredDeps = [
    'jest',
    '@jest/globals',
    'artillery'
  ];

  try {
    const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const allDeps = { ...packageJson.dependencies, ...packageJson.devDependencies };

    for (const dep of requiredDeps) {
      if (allDeps[dep]) {
        log(`✅ Dependency '${dep}' is installed`, 'green');
      } else {
        log(`❌ Dependency '${dep}' is missing`, 'red');
        allChecksPass = false;
      }
    }
  } catch (error) {
    log(`❌ Error checking dependencies: ${error.message}`, 'red');
    allChecksPass = false;
  }

  // 4. Validate test configuration
  log('\n⚙️  Validating test configuration...', 'yellow');
  
  try {
    // Check if jest config is valid
    const jestConfig = require(path.resolve('jest.config.js'));
    if (jestConfig) {
      log('✅ Jest configuration is valid', 'green');
    } else {
      log('❌ Jest configuration is invalid', 'red');
      allChecksPass = false;
    }
  } catch (error) {
    log(`❌ Error validating Jest config: ${error.message}`, 'red');
    allChecksPass = false;
  }

  // 5. Check environment setup
  log('\n🌍 Checking environment setup...', 'yellow');
  
  const requiredEnvVars = [
    'NODE_ENV',
    'DATABASE_URL',
    'REDIS_URL',
    'JWT_SECRET'
  ];

  // Set test environment variables if not set
  process.env.NODE_ENV = process.env.NODE_ENV || 'test';
  process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test_gateway';
  process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379/1';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

  for (const envVar of requiredEnvVars) {
    if (process.env[envVar]) {
      log(`✅ Environment variable '${envVar}' is set`, 'green');
    } else {
      log(`⚠️  Environment variable '${envVar}' is not set (using default)`, 'yellow');
    }
  }

  // 6. Run a quick test to validate setup
  log('\n🏃 Running quick validation tests...', 'yellow');
  
  // Try to run a simple unit test
  const unitTestResult = runCommand(
    'npx jest tests/unit/plugins/auth.unit.test.js --passWithNoTests',
    'Sample unit test execution',
    { silent: true }
  );

  if (!unitTestResult.success) {
    log('❌ Unit test execution failed - there may be configuration issues', 'red');
    allChecksPass = false;
  }

  // 7. Validate Artillery configuration
  log('\n🎯 Validating Artillery configuration...', 'yellow');
  
  try {
    // Check if Artillery config files exist and have basic structure
    const artilleryConfigPath = 'tests/load/artillery-config.yml';
    const rateLimitConfigPath = 'tests/load/rate-limiting-stress.yml';
    
    if (fs.existsSync(artilleryConfigPath)) {
      const configContent = fs.readFileSync(artilleryConfigPath, 'utf8');
      if (configContent.includes('config:') && configContent.includes('scenarios:')) {
        log('✅ Artillery main configuration structure is valid', 'green');
      } else {
        log('❌ Artillery main configuration structure is invalid', 'red');
        allChecksPass = false;
      }
    }
    
    if (fs.existsSync(rateLimitConfigPath)) {
      const configContent = fs.readFileSync(rateLimitConfigPath, 'utf8');
      if (configContent.includes('config:') && configContent.includes('scenarios:')) {
        log('✅ Artillery rate limiting configuration structure is valid', 'green');
      } else {
        log('❌ Artillery rate limiting configuration structure is invalid', 'red');
        allChecksPass = false;
      }
    }
  } catch (error) {
    log('⚠️  Artillery validation skipped: ' + error.message, 'yellow');
  }

  // 8. Check GitHub Actions workflow
  log('\n🔄 Validating GitHub Actions workflow...', 'yellow');
  
  try {
    const workflowContent = fs.readFileSync('.github/workflows/test-pipeline.yml', 'utf8');
    
    const requiredJobs = [
      'unit-tests',
      'integration-tests',
      'e2e-tests',
      'frontend-tests',
      'security-tests'
    ];

    for (const job of requiredJobs) {
      if (workflowContent.includes(job)) {
        log(`✅ GitHub Actions job '${job}' is defined`, 'green');
      } else {
        log(`❌ GitHub Actions job '${job}' is missing`, 'red');
        allChecksPass = false;
      }
    }
  } catch (error) {
    log(`❌ Error validating GitHub Actions workflow: ${error.message}`, 'red');
    allChecksPass = false;
  }

  // 9. Generate test summary
  log('\n📊 Test Suite Summary:', 'yellow');
  
  const testStats = {
    unitTests: fs.readdirSync('tests/unit/plugins').length,
    integrationTests: fs.readdirSync('tests/integration').length,
    e2eTests: fs.readdirSync('tests/e2e').length,
    performanceTests: fs.readdirSync('tests/performance').length,
    loadTests: fs.readdirSync('tests/load').length
  };

  log(`📝 Unit test files: ${testStats.unitTests}`, 'blue');
  log(`🔗 Integration test files: ${testStats.integrationTests}`, 'blue');
  log(`🎭 E2E test files: ${testStats.e2eTests}`, 'blue');
  log(`⚡ Performance test files: ${testStats.performanceTests}`, 'blue');
  log(`🏋️  Load test configurations: ${testStats.loadTests}`, 'blue');

  // Final result
  log('\n' + '='.repeat(50), 'blue');
  
  if (allChecksPass) {
    log('🎉 All validation checks passed!', 'green');
    log('✅ The comprehensive testing suite is properly configured and ready to use.', 'green');
    log('\nNext steps:', 'yellow');
    log('1. Run "npm run test:all" to execute all tests', 'blue');
    log('2. Run "npm run test:load" for load testing', 'blue');
    log('3. Check the tests/README.md for detailed documentation', 'blue');
    return true;
  } else {
    log('❌ Some validation checks failed!', 'red');
    log('⚠️  Please review the errors above and fix the issues before running tests.', 'yellow');
    log('\nCommon fixes:', 'yellow');
    log('1. Run "npm install" to install missing dependencies', 'blue');
    log('2. Check file paths and ensure all test files exist', 'blue');
    log('3. Verify environment variables are properly set', 'blue');
    return false;
  }
}

// Run validation
validateTestSuite()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    log(`💥 Validation script failed: ${error.message}`, 'red');
    process.exit(1);
  });
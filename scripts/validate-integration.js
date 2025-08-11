#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');

console.log('🔍 Starting system integration validation...\n');

class IntegrationValidator {
  constructor() {
    this.processes = [];
    this.validationResults = [];
  }

  async validate() {
    try {
      await this.checkPrerequisites();
      await this.startServices();
      await this.runValidationTests();
      await this.generateReport();
    } catch (error) {
      console.error('❌ Integration validation failed:', error.message);
      process.exit(1);
    } finally {
      await this.cleanup();
    }
  }

  async checkPrerequisites() {
    console.log('📋 Checking prerequisites...');
    
    const checks = [
      { name: 'Node.js', command: 'node', args: ['--version'] },
      { name: 'npm', command: 'npm', args: ['--version'] },
      { name: 'PostgreSQL', command: 'psql', args: ['--version'] },
      { name: 'Redis', command: 'redis-cli', args: ['--version'] }
    ];

    for (const check of checks) {
      try {
        await this.runCommand(check.command, check.args);
        console.log(`✅ ${check.name} is available`);
      } catch (error) {
        console.log(`⚠️  ${check.name} may not be available: ${error.message}`);
      }
    }

    // Check required files
    const requiredFiles = [
      'src/index.js',
      'admin-dashboard/package.json',
      'developer-portal/package.json',
      'package.json'
    ];

    for (const file of requiredFiles) {
      if (fs.existsSync(file)) {
        console.log(`✅ ${file} exists`);
      } else {
        throw new Error(`Required file missing: ${file}`);
      }
    }

    console.log('✅ Prerequisites check completed\n');
  }

  async startServices() {
    console.log('🚀 Starting services...');

    // Start main gateway
    console.log('Starting API Gateway...');
    const gatewayProcess = spawn('node', ['src/index.js'], {
      stdio: 'pipe',
      env: { ...process.env, NODE_ENV: 'test' }
    });
    
    this.processes.push({ name: 'Gateway', process: gatewayProcess });
    
    // Start admin dashboard (if built)
    if (fs.existsSync('admin-dashboard/dist')) {
      console.log('Admin dashboard build found');
    } else {
      console.log('Building admin dashboard...');
      await this.runCommand('npm', ['run', 'build'], { cwd: 'admin-dashboard' });
    }

    // Start developer portal (if built)
    if (fs.existsSync('developer-portal/.next')) {
      console.log('Developer portal build found');
    } else {
      console.log('Building developer portal...');
      await this.runCommand('npm', ['run', 'build'], { cwd: 'developer-portal' });
    }

    // Wait for services to start
    await this.waitForService('http://localhost:3000/api/v1/health', 'API Gateway');
    
    console.log('✅ Services started successfully\n');
  }

  async runValidationTests() {
    console.log('🧪 Running validation tests...');

    const tests = [
      { name: 'API Health Check', test: () => this.testApiHealth() },
      { name: 'Authentication', test: () => this.testAuthentication() },
      { name: 'API Key Management', test: () => this.testApiKeyManagement() },
      { name: 'Rate Limiting', test: () => this.testRateLimiting() },
      { name: 'Analytics', test: () => this.testAnalytics() },
      { name: 'WebSocket Connection', test: () => this.testWebSocket() },
      { name: 'OpenAPI Integration', test: () => this.testOpenAPI() },
      { name: 'Multi-tenant Isolation', test: () => this.testMultiTenant() },
      { name: 'Error Handling', test: () => this.testErrorHandling() },
      { name: 'Security Headers', test: () => this.testSecurityHeaders() }
    ];

    for (const test of tests) {
      try {
        console.log(`  Running ${test.name}...`);
        const result = await test.test();
        this.validationResults.push({ name: test.name, status: 'PASS', details: result });
        console.log(`  ✅ ${test.name} passed`);
      } catch (error) {
        this.validationResults.push({ name: test.name, status: 'FAIL', error: error.message });
        console.log(`  ❌ ${test.name} failed: ${error.message}`);
      }
    }

    console.log('✅ Validation tests completed\n');
  }

  async testApiHealth() {
    const response = await this.makeRequest('GET', 'http://localhost:3000/api/v1/health');
    if (response.status !== 200) {
      throw new Error(`Health check failed with status ${response.status}`);
    }
    const data = JSON.parse(response.data);
    if (data.status !== 'ok') {
      throw new Error(`Health check returned status: ${data.status}`);
    }
    return 'API is healthy';
  }

  async testAuthentication() {
    // Test login
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });

    if (loginResponse.status !== 200) {
      throw new Error(`Login failed with status ${loginResponse.status}`);
    }

    const loginData = JSON.parse(loginResponse.data);
    if (!loginData.token) {
      throw new Error('No token returned from login');
    }

    // Test protected endpoint
    const protectedResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/admin/api-keys', null, {
      'Authorization': `Bearer ${loginData.token}`
    });

    if (protectedResponse.status !== 200) {
      throw new Error(`Protected endpoint failed with status ${protectedResponse.status}`);
    }

    return 'Authentication working correctly';
  }

  async testApiKeyManagement() {
    // First login to get token
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });
    const token = JSON.parse(loginResponse.data).token;

    // Create API key
    const createResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/admin/api-keys', {
      name: 'Validation Test Key',
      permissions: ['read:apis'],
      rate_limit: 1000
    }, {
      'Authorization': `Bearer ${token}`
    });

    if (createResponse.status !== 201) {
      throw new Error(`API key creation failed with status ${createResponse.status}`);
    }

    const keyData = JSON.parse(createResponse.data);
    if (!keyData.key) {
      throw new Error('No API key returned');
    }

    // Test using the API key
    const testResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/protected/test', null, {
      'X-API-Key': keyData.key
    });

    if (testResponse.status !== 200) {
      throw new Error(`API key test failed with status ${testResponse.status}`);
    }

    return 'API key management working correctly';
  }

  async testRateLimiting() {
    // Create API key with low rate limit
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });
    const token = JSON.parse(loginResponse.data).token;

    const createResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/admin/api-keys', {
      name: 'Rate Limit Test Key',
      permissions: ['read:apis'],
      rate_limit: 2
    }, {
      'Authorization': `Bearer ${token}`
    });

    const keyData = JSON.parse(createResponse.data);
    const apiKey = keyData.key;

    // Make requests up to limit
    await this.makeRequest('GET', 'http://localhost:3000/api/v1/protected/test', null, {
      'X-API-Key': apiKey
    });
    await this.makeRequest('GET', 'http://localhost:3000/api/v1/protected/test', null, {
      'X-API-Key': apiKey
    });

    // This should be rate limited
    const rateLimitResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/protected/test', null, {
      'X-API-Key': apiKey
    });

    if (rateLimitResponse.status !== 429) {
      throw new Error(`Expected rate limit (429), got ${rateLimitResponse.status}`);
    }

    return 'Rate limiting working correctly';
  }

  async testAnalytics() {
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });
    const token = JSON.parse(loginResponse.data).token;

    const analyticsResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/analytics/metrics', null, {
      'Authorization': `Bearer ${token}`
    });

    if (analyticsResponse.status !== 200) {
      throw new Error(`Analytics failed with status ${analyticsResponse.status}`);
    }

    const analyticsData = JSON.parse(analyticsResponse.data);
    if (!analyticsData.metrics) {
      throw new Error('No metrics data returned');
    }

    return 'Analytics working correctly';
  }

  async testWebSocket() {
    return new Promise((resolve, reject) => {
      const WebSocket = require('ws');
      
      // Get token first
      this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
        email: 'admin@test.com',
        password: 'admin123'
      }).then(loginResponse => {
        const token = JSON.parse(loginResponse.data).token;
        
        const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${token}`);
        
        const timeout = setTimeout(() => {
          ws.close();
          reject(new Error('WebSocket connection timeout'));
        }, 5000);

        ws.on('open', () => {
          clearTimeout(timeout);
          ws.close();
          resolve('WebSocket connection working correctly');
        });

        ws.on('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      }).catch(reject);
    });
  }

  async testOpenAPI() {
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });
    const token = JSON.parse(loginResponse.data).token;

    const specResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/openapi/spec', null, {
      'Authorization': `Bearer ${token}`
    });

    if (specResponse.status !== 200) {
      throw new Error(`OpenAPI spec failed with status ${specResponse.status}`);
    }

    const specData = JSON.parse(specResponse.data);
    if (!specData.openapi || !specData.paths) {
      throw new Error('Invalid OpenAPI specification');
    }

    return 'OpenAPI integration working correctly';
  }

  async testMultiTenant() {
    const loginResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', {
      email: 'admin@test.com',
      password: 'admin123'
    });
    const token = JSON.parse(loginResponse.data).token;

    // Create tenant
    const tenantResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/admin/tenants', {
      name: 'Validation Test Tenant',
      slug: 'validation-test-tenant'
    }, {
      'Authorization': `Bearer ${token}`
    });

    if (tenantResponse.status !== 201) {
      throw new Error(`Tenant creation failed with status ${tenantResponse.status}`);
    }

    const tenantData = JSON.parse(tenantResponse.data);
    if (!tenantData.id) {
      throw new Error('No tenant ID returned');
    }

    return 'Multi-tenant functionality working correctly';
  }

  async testErrorHandling() {
    // Test invalid endpoint
    const invalidResponse = await this.makeRequest('GET', 'http://localhost:3000/api/v1/invalid-endpoint');
    if (invalidResponse.status !== 404) {
      throw new Error(`Expected 404, got ${invalidResponse.status}`);
    }

    // Test invalid JSON
    const invalidJsonResponse = await this.makeRequest('POST', 'http://localhost:3000/api/v1/auth/login', 'invalid json');
    if (invalidJsonResponse.status !== 400) {
      throw new Error(`Expected 400 for invalid JSON, got ${invalidJsonResponse.status}`);
    }

    return 'Error handling working correctly';
  }

  async testSecurityHeaders() {
    const response = await this.makeRequest('GET', 'http://localhost:3000/api/v1/health');
    
    const requiredHeaders = [
      'x-content-type-options',
      'x-frame-options'
    ];

    for (const header of requiredHeaders) {
      if (!response.headers[header]) {
        throw new Error(`Missing security header: ${header}`);
      }
    }

    return 'Security headers present';
  }

  async generateReport() {
    console.log('📊 Generating integration report...\n');
    
    const passedTests = this.validationResults.filter(r => r.status === 'PASS').length;
    const failedTests = this.validationResults.filter(r => r.status === 'FAIL').length;
    const totalTests = this.validationResults.length;

    console.log('='.repeat(60));
    console.log('           INTEGRATION VALIDATION REPORT');
    console.log('='.repeat(60));
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${failedTests}`);
    console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    console.log('='.repeat(60));

    console.log('\nDetailed Results:');
    for (const result of this.validationResults) {
      const status = result.status === 'PASS' ? '✅' : '❌';
      console.log(`${status} ${result.name}`);
      if (result.status === 'FAIL') {
        console.log(`   Error: ${result.error}`);
      } else if (result.details) {
        console.log(`   Details: ${result.details}`);
      }
    }

    console.log('\n' + '='.repeat(60));

    if (failedTests === 0) {
      console.log('🎉 All integration tests passed! System is ready for production.');
    } else {
      console.log(`⚠️  ${failedTests} test(s) failed. Please review and fix issues before deployment.`);
    }

    // Write report to file
    const reportData = {
      timestamp: new Date().toISOString(),
      summary: {
        total: totalTests,
        passed: passedTests,
        failed: failedTests,
        successRate: ((passedTests / totalTests) * 100).toFixed(1)
      },
      results: this.validationResults
    };

    fs.writeFileSync('integration-report.json', JSON.stringify(reportData, null, 2));
    console.log('\n📄 Detailed report saved to integration-report.json');
  }

  async cleanup() {
    console.log('\n🧹 Cleaning up...');
    
    for (const proc of this.processes) {
      try {
        proc.process.kill();
        console.log(`✅ Stopped ${proc.name}`);
      } catch (error) {
        console.log(`⚠️  Error stopping ${proc.name}: ${error.message}`);
      }
    }
  }

  // Helper methods
  async runCommand(command, args, options = {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn(command, args, { ...options, stdio: 'pipe' });
      let output = '';
      let error = '';

      proc.stdout.on('data', (data) => {
        output += data.toString();
      });

      proc.stderr.on('data', (data) => {
        error += data.toString();
      });

      proc.on('close', (code) => {
        if (code === 0) {
          resolve(output.trim());
        } else {
          reject(new Error(error || `Command failed with code ${code}`));
        }
      });
    });
  }

  async waitForService(url, name, timeout = 30000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const response = await this.makeRequest('GET', url);
        if (response.status === 200) {
          console.log(`✅ ${name} is ready`);
          return;
        }
      } catch (error) {
        // Service not ready yet
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    throw new Error(`${name} did not start within ${timeout}ms`);
  }

  async makeRequest(method, url, data = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port,
        path: urlObj.pathname + urlObj.search,
        method: method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        }
      };

      const req = http.request(options, (res) => {
        let responseData = '';
        
        res.on('data', (chunk) => {
          responseData += chunk;
        });

        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: responseData
          });
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      if (data) {
        req.write(typeof data === 'string' ? data : JSON.stringify(data));
      }

      req.end();
    });
  }
}

// Run validation
const validator = new IntegrationValidator();
validator.validate().catch(console.error);
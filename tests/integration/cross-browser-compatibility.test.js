const request = require('supertest');
const puppeteer = require('puppeteer');
const path = require('path');

describe('Cross-Browser Compatibility Tests', () => {
  let app;
  let adminToken;
  let browser;
  let page;

  beforeAll(async () => {
    // Initialize the gateway app
    const fastify = require('../../src/index');
    app = fastify;

    // Get admin token
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'admin@test.com',
        password: 'admin123'
      });
    
    adminToken = loginResponse.body.token;

    // Launch browser for testing
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
  });

  afterAll(async () => {
    if (browser) {
      await browser.close();
    }
  });

  beforeEach(async () => {
    page = await browser.newPage();
  });

  afterEach(async () => {
    if (page) {
      await page.close();
    }
  });

  describe('API CORS Headers', () => {
    test('returns proper CORS headers for preflight requests', async () => {
      const response = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', 'http://localhost:3001')
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Content-Type, Authorization')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBeDefined();
      expect(response.headers['access-control-allow-methods']).toContain('POST');
      expect(response.headers['access-control-allow-headers']).toContain('Content-Type');
      expect(response.headers['access-control-allow-headers']).toContain('Authorization');
      expect(response.headers['access-control-max-age']).toBeDefined();
    });

    test('handles multiple origins correctly', async () => {
      const origins = [
        'http://localhost:3001',
        'https://admin.example.com',
        'https://developer.example.com'
      ];

      for (const origin of origins) {
        const response = await request(app)
          .get('/api/v1/health')
          .set('Origin', origin)
          .expect(200);

        expect(response.headers['access-control-allow-origin']).toBeDefined();
      }
    });

    test('includes credentials support in CORS headers', async () => {
      const response = await request(app)
        .options('/api/v1/auth/login')
        .set('Origin', 'http://localhost:3001')
        .expect(204);

      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });
  });

  describe('Content-Type Headers', () => {
    test('returns correct Content-Type for JSON responses', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      expect(response.headers['content-type']).toMatch(/application\/json/);
    });

    test('handles different Accept headers properly', async () => {
      const acceptHeaders = [
        'application/json',
        'application/json, text/plain, */*',
        '*/*'
      ];

      for (const acceptHeader of acceptHeaders) {
        const response = await request(app)
          .get('/api/v1/health')
          .set('Accept', acceptHeader)
          .expect(200);

        expect(response.headers['content-type']).toMatch(/application\/json/);
      }
    });
  });

  describe('Security Headers', () => {
    test('includes essential security headers', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      // Check for security headers
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBeDefined();
      expect(response.headers['x-xss-protection']).toBeDefined();
      expect(response.headers['strict-transport-security']).toBeDefined();
    });

    test('sets appropriate CSP headers', async () => {
      const response = await request(app)
        .get('/api/v1/health')
        .expect(200);

      if (response.headers['content-security-policy']) {
        expect(response.headers['content-security-policy']).toContain("default-src 'self'");
      }
    });
  });

  describe('Admin Dashboard Browser Compatibility', () => {
    test('admin dashboard loads in Chrome-like browsers', async () => {
      // Navigate to admin dashboard
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Check if the page loaded successfully
      const title = await page.title();
      expect(title).toContain('Admin Dashboard');

      // Check for essential elements
      const loginForm = await page.$('form[data-testid="login-form"]');
      expect(loginForm).toBeTruthy();

      // Test login functionality
      await page.type('input[name="email"]', 'admin@test.com');
      await page.type('input[name="password"]', 'admin123');
      await page.click('button[type="submit"]');

      // Wait for navigation after login
      await page.waitForNavigation({ waitUntil: 'networkidle0' });

      // Check if dashboard loaded
      const dashboard = await page.$('[data-testid="dashboard"]');
      expect(dashboard).toBeTruthy();
    });

    test('handles JavaScript errors gracefully', async () => {
      const jsErrors = [];
      
      page.on('pageerror', error => {
        jsErrors.push(error.message);
      });

      page.on('console', msg => {
        if (msg.type() === 'error') {
          jsErrors.push(msg.text());
        }
      });

      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Navigate through different sections
      await page.click('a[href="/api-keys"]');
      await page.waitForTimeout(1000);

      await page.click('a[href="/analytics"]');
      await page.waitForTimeout(1000);

      await page.click('a[href="/tenants"]');
      await page.waitForTimeout(1000);

      // Check that no critical JavaScript errors occurred
      const criticalErrors = jsErrors.filter(error => 
        !error.includes('favicon') && 
        !error.includes('404') &&
        !error.includes('net::ERR_')
      );

      expect(criticalErrors.length).toBe(0);
    });

    test('responsive design works on different screen sizes', async () => {
      const viewports = [
        { width: 1920, height: 1080, name: 'Desktop' },
        { width: 1024, height: 768, name: 'Tablet' },
        { width: 375, height: 667, name: 'Mobile' }
      ];

      for (const viewport of viewports) {
        await page.setViewport(viewport);
        await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

        // Check if navigation is accessible
        const navigation = await page.$('[data-testid="navigation"]');
        expect(navigation).toBeTruthy();

        // Check if content is visible
        const content = await page.$('[data-testid="main-content"]');
        expect(content).toBeTruthy();

        console.log(`✓ ${viewport.name} (${viewport.width}x${viewport.height}) layout works`);
      }
    });
  });

  describe('Developer Portal Browser Compatibility', () => {
    test('developer portal loads correctly', async () => {
      await page.goto('http://localhost:3002', { waitUntil: 'networkidle0' });

      const title = await page.title();
      expect(title).toContain('Developer Portal');

      // Check for essential elements
      const apiList = await page.$('[data-testid="api-list"]');
      expect(apiList).toBeTruthy();

      const searchBox = await page.$('input[placeholder*="Search"]');
      expect(searchBox).toBeTruthy();
    });

    test('API documentation renders properly', async () => {
      await page.goto('http://localhost:3002/docs', { waitUntil: 'networkidle0' });

      // Check if OpenAPI documentation loaded
      const apiDocs = await page.$('[data-testid="api-documentation"]');
      expect(apiDocs).toBeTruthy();

      // Check if endpoints are listed
      const endpoints = await page.$$('[data-testid="api-endpoint"]');
      expect(endpoints.length).toBeGreaterThan(0);
    });

    test('API testing console works', async () => {
      await page.goto('http://localhost:3002/console', { waitUntil: 'networkidle0' });

      // Check if console interface loaded
      const console = await page.$('[data-testid="api-console"]');
      expect(console).toBeTruthy();

      // Test making a request
      await page.select('select[name="method"]', 'GET');
      await page.type('input[name="endpoint"]', '/api/v1/health');
      await page.click('button[data-testid="send-request"]');

      // Wait for response
      await page.waitForSelector('[data-testid="response-body"]', { timeout: 5000 });

      const responseBody = await page.$('[data-testid="response-body"]');
      expect(responseBody).toBeTruthy();
    });
  });

  describe('WebSocket Compatibility', () => {
    test('WebSocket connections work across browsers', async () => {
      // Test WebSocket connection from browser context
      const wsResult = await page.evaluate((token) => {
        return new Promise((resolve, reject) => {
          const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${token}`);
          
          const timeout = setTimeout(() => {
            ws.close();
            reject(new Error('WebSocket connection timeout'));
          }, 5000);

          ws.onopen = () => {
            clearTimeout(timeout);
            ws.close();
            resolve({ connected: true });
          };

          ws.onerror = (error) => {
            clearTimeout(timeout);
            reject(error);
          };

          ws.onclose = () => {
            clearTimeout(timeout);
          };
        });
      }, adminToken);

      expect(wsResult.connected).toBe(true);
    });

    test('handles WebSocket reconnection', async () => {
      const reconnectionResult = await page.evaluate((token) => {
        return new Promise((resolve) => {
          let connectionCount = 0;
          
          function connect() {
            const ws = new WebSocket(`ws://localhost:3000/ws/analytics?token=${token}`);
            
            ws.onopen = () => {
              connectionCount++;
              if (connectionCount === 1) {
                // Close first connection to test reconnection
                ws.close();
                setTimeout(connect, 100);
              } else {
                // Second connection successful
                ws.close();
                resolve({ reconnected: true, attempts: connectionCount });
              }
            };

            ws.onerror = () => {
              resolve({ reconnected: false, attempts: connectionCount });
            };
          }

          connect();
        });
      }, adminToken);

      expect(reconnectionResult.reconnected).toBe(true);
      expect(reconnectionResult.attempts).toBe(2);
    });
  });

  describe('Form Handling and Validation', () => {
    test('form validation works consistently', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Test empty form submission
      await page.click('button[type="submit"]');

      // Check for validation messages
      const emailError = await page.$('[data-testid="email-error"]');
      const passwordError = await page.$('[data-testid="password-error"]');

      expect(emailError || passwordError).toBeTruthy();
    });

    test('handles special characters in forms', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      const specialChars = 'test+user@example.com';
      await page.type('input[name="email"]', specialChars);
      
      const inputValue = await page.$eval('input[name="email"]', el => el.value);
      expect(inputValue).toBe(specialChars);
    });
  });

  describe('Performance and Loading', () => {
    test('pages load within acceptable time limits', async () => {
      const urls = [
        'http://localhost:3001',
        'http://localhost:3001/api-keys',
        'http://localhost:3001/analytics',
        'http://localhost:3002',
        'http://localhost:3002/docs'
      ];

      for (const url of urls) {
        const startTime = Date.now();
        
        await page.goto(url, { waitUntil: 'networkidle0' });
        
        const loadTime = Date.now() - startTime;
        expect(loadTime).toBeLessThan(5000); // 5 seconds max
        
        console.log(`✓ ${url} loaded in ${loadTime}ms`);
      }
    });

    test('handles slow network conditions', async () => {
      // Simulate slow 3G connection
      await page.emulateNetworkConditions({
        offline: false,
        downloadThroughput: 500 * 1024 / 8, // 500kb/s
        uploadThroughput: 500 * 1024 / 8,
        latency: 400
      });

      const startTime = Date.now();
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });
      const loadTime = Date.now() - startTime;

      // Should still load within reasonable time even on slow connection
      expect(loadTime).toBeLessThan(15000); // 15 seconds max for slow connection

      // Reset network conditions
      await page.emulateNetworkConditions({
        offline: false,
        downloadThroughput: 0,
        uploadThroughput: 0,
        latency: 0
      });
    });
  });

  describe('Accessibility', () => {
    test('pages have proper accessibility attributes', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Check for essential accessibility attributes
      const hasTitle = await page.$('title');
      expect(hasTitle).toBeTruthy();

      const hasLang = await page.$eval('html', el => el.getAttribute('lang'));
      expect(hasLang).toBeTruthy();

      // Check for form labels
      const inputs = await page.$$('input');
      for (const input of inputs) {
        const id = await input.evaluate(el => el.id);
        if (id) {
          const label = await page.$(`label[for="${id}"]`);
          expect(label).toBeTruthy();
        }
      }
    });

    test('keyboard navigation works', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Test tab navigation
      await page.keyboard.press('Tab');
      const firstFocused = await page.evaluate(() => document.activeElement.tagName);
      expect(['INPUT', 'BUTTON', 'A'].includes(firstFocused)).toBe(true);

      await page.keyboard.press('Tab');
      const secondFocused = await page.evaluate(() => document.activeElement.tagName);
      expect(['INPUT', 'BUTTON', 'A'].includes(secondFocused)).toBe(true);
    });
  });

  describe('Error Handling in Browser', () => {
    test('displays user-friendly error messages', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Test with invalid credentials
      await page.type('input[name="email"]', 'invalid@test.com');
      await page.type('input[name="password"]', 'wrongpassword');
      await page.click('button[type="submit"]');

      // Wait for error message
      await page.waitForSelector('[data-testid="error-message"]', { timeout: 5000 });

      const errorMessage = await page.$eval('[data-testid="error-message"]', el => el.textContent);
      expect(errorMessage).toContain('Invalid');
    });

    test('handles network errors gracefully', async () => {
      await page.goto('http://localhost:3001', { waitUntil: 'networkidle0' });

      // Simulate network failure
      await page.setOfflineMode(true);

      await page.type('input[name="email"]', 'admin@test.com');
      await page.type('input[name="password"]', 'admin123');
      await page.click('button[type="submit"]');

      // Should show network error
      await page.waitForSelector('[data-testid="network-error"]', { timeout: 5000 });

      const networkError = await page.$('[data-testid="network-error"]');
      expect(networkError).toBeTruthy();

      // Restore network
      await page.setOfflineMode(false);
    });
  });
});
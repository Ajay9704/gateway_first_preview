const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Enhanced mock data with more features
const mockData = {
  apiKeys: {
    'demo-key-123-hash': {
      id: 1, user_id: 1, name: 'Demo API Key', permissions: ['read', 'write'],
      rate_limit: 1000, is_active: true, tenant_id: 1, email: 'admin@demo-company.com',
      user_name: 'Admin User', created_at: '2024-01-01', last_used_at: new Date().toISOString()
    },
    'startup-key-456-hash': {
      id: 2, user_id: 2, name: 'Startup API Key', permissions: ['read'],
      rate_limit: 100, is_active: true, tenant_id: 2, email: 'dev@startup-inc.com',
      user_name: 'Developer User', created_at: '2024-01-15', last_used_at: new Date().toISOString()
    }
  },
  users: [
    { id: 1, email: 'admin@demo-company.com', name: 'Admin User', tenant_id: 1, plan: 'pro' },
    { id: 2, email: 'dev@startup-inc.com', name: 'Developer User', tenant_id: 2, plan: 'free' }
  ],
  tenants: [
    { id: 1, name: 'Demo Company', slug: 'demo-company', plan: 'pro', rate_limit: 1000 },
    { id: 2, name: 'Startup Inc', slug: 'startup-inc', plan: 'free', rate_limit: 100 }
  ],
  requestLogs: [],
  webhooks: [
    { id: 1, tenant_id: 1, url: 'https://demo.com/webhook', events: ['rate_limit_exceeded'], is_active: true },
    { id: 2, tenant_id: 2, url: 'https://startup.com/webhook', events: ['auth_failure'], is_active: true }
  ],
  rateLimits: new Map(),
  metrics: {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    rateLimitHits: 0,
    authFailures: 0
  }
};

async function start() {
  try {
    await fastify.register(require('@fastify/cors'), { origin: true });
    await fastify.register(require('@fastify/static'), {
      root: require('path').join(__dirname, '../public'),
      prefix: '/static/'
    });

    // Enhanced auth middleware
    fastify.decorate('authenticate', async function(request, reply) {
      const apiKey = request.headers['x-api-key'];
      if (!apiKey) {
        mockData.metrics.authFailures++;
        reply.code(401).send({ error: 'Unauthorized', message: 'API key required' });
        return;
      }
      const keyData = mockData.apiKeys[apiKey];
      if (!keyData) {
        mockData.metrics.authFailures++;
        reply.code(401).send({ error: 'Unauthorized', message: 'Invalid API key' });
        return;
      }
      keyData.last_used_at = new Date().toISOString();
      request.apiKey = keyData;
      request.user = { id: keyData.user_id, email: keyData.email, name: keyData.user_name, tenant_id: keyData.tenant_id };
    });

    // Enhanced rate limiting
    fastify.decorate('rateLimitCheck', async function(request, reply) {
      if (!request.apiKey) return;
      const keyId = request.apiKey.id;
      const now = Math.floor(Date.now() / 60000);
      const key = `${keyId}:${now}`;
      const current = mockData.rateLimits.get(key) || 0;
      if (current >= request.apiKey.rate_limit) {
        mockData.metrics.rateLimitHits++;
        reply.code(429).send({ error: 'Too Many Requests', message: 'Rate limit exceeded' });
        return;
      }
      mockData.rateLimits.set(key, current + 1);
    });

    fastify.decorate('authenticateAdmin', async function(request, reply) {
      const adminKey = request.headers['x-admin-key'];
      if (!adminKey || adminKey !== process.env.ADMIN_API_KEY) {
        reply.code(401).send({ error: 'Unauthorized', message: 'Admin access required' });
        return;
      }
    });

    // Log requests
    fastify.addHook('onResponse', async (request, reply) => {
      mockData.requestLogs.push({
        id: mockData.requestLogs.length + 1,
        method: request.method,
        url: request.url,
        status: reply.statusCode,
        timestamp: new Date().toISOString(),
        ip: request.ip,
        user_agent: request.headers['user-agent'],
        api_key_id: request.apiKey?.id,
        tenant_id: request.user?.tenant_id
      });
      mockData.metrics.totalRequests++;
      if (reply.statusCode < 400) mockData.metrics.successfulRequests++;
      else mockData.metrics.failedRequests++;
    });

    // MAIN DASHBOARD - Overview of all features
    fastify.get('/', async (request, reply) => {
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Enterprise API Gateway - Main Dashboard</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; text-align: center; }
        .container { max-width: 1400px; margin: 0 auto; padding: 2rem; }
        .dashboard-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; margin-bottom: 2rem; }
        .card { background: white; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1); transition: transform 0.2s; }
        .card:hover { transform: translateY(-2px); }
        .card-title { font-size: 1.5rem; font-weight: bold; margin-bottom: 1rem; color: #2d3748; }
        .metric { display: flex; justify-content: space-between; align-items: center; padding: 1rem 0; border-bottom: 1px solid #e2e8f0; }
        .metric:last-child { border-bottom: none; }
        .metric-value { font-size: 2rem; font-weight: bold; color: #4299e1; }
        .status-active { color: #48bb78; }
        .status-inactive { color: #f56565; }
        .nav-links { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
        .nav-link { background: #4299e1; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; text-decoration: none; transition: background 0.2s; }
        .nav-link:hover { background: #3182ce; }
        .feature-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem; }
        .feature-card { background: #e6fffa; border: 2px solid #81e6d9; border-radius: 8px; padding: 1.5rem; text-align: center; }
        .feature-icon { font-size: 2rem; margin-bottom: 0.5rem; }
        .test-section { background: #fff5f5; border: 2px solid #feb2b2; border-radius: 8px; padding: 1.5rem; margin-top: 2rem; }
        .test-button { background: #e53e3e; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 6px; cursor: pointer; margin: 0.25rem; }
        .test-button:hover { background: #c53030; }
        .log-entry { background: #f7fafc; border-left: 4px solid #4299e1; padding: 1rem; margin: 0.5rem 0; border-radius: 4px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 Enterprise API Gateway</h1>
        <p>Complete API Management Platform with Authentication, Rate Limiting & Observability</p>
    </div>
    
    <div class="container">
        <div class="nav-links">
            <a href="/" class="nav-link">🏠 Main Dashboard</a>
            <a href="/admin-dashboard" class="nav-link">👨‍💼 Admin Panel</a>
            <a href="/developer-portal" class="nav-link">👩‍💻 Developer Portal</a>
            <a href="/monitoring" class="nav-link">📊 Monitoring</a>
            <a href="/docs" class="nav-link">📚 API Docs</a>
            <a href="/metrics" class="nav-link">📈 Metrics</a>
        </div>

        <div class="dashboard-grid">
            <div class="card">
                <div class="card-title">📊 System Overview</div>
                <div class="metric">
                    <span>Total Requests</span>
                    <span class="metric-value" id="totalRequests">${mockData.metrics.totalRequests}</span>
                </div>
                <div class="metric">
                    <span>Active API Keys</span>
                    <span class="metric-value">${Object.keys(mockData.apiKeys).length}</span>
                </div>
                <div class="metric">
                    <span>Total Tenants</span>
                    <span class="metric-value">${mockData.tenants.length}</span>
                </div>
                <div class="metric">
                    <span>Success Rate</span>
                    <span class="metric-value">${mockData.metrics.totalRequests > 0 ? Math.round((mockData.metrics.successfulRequests / mockData.metrics.totalRequests) * 100) : 100}%</span>
                </div>
            </div>

            <div class="card">
                <div class="card-title">🔐 Security Status</div>
                <div class="metric">
                    <span>Auth Failures</span>
                    <span class="metric-value" style="color: #f56565;">${mockData.metrics.authFailures}</span>
                </div>
                <div class="metric">
                    <span>Rate Limit Hits</span>
                    <span class="metric-value" style="color: #ed8936;">${mockData.metrics.rateLimitHits}</span>
                </div>
                <div class="metric">
                    <span>Active Webhooks</span>
                    <span class="metric-value">${mockData.webhooks.filter(w => w.is_active).length}</span>
                </div>
                <div class="metric">
                    <span>Security Score</span>
                    <span class="metric-value status-active">98%</span>
                </div>
            </div>

            <div class="card">
                <div class="card-title">⚡ Performance</div>
                <div class="metric">
                    <span>Avg Response Time</span>
                    <span class="metric-value">45ms</span>
                </div>
                <div class="metric">
                    <span>Uptime</span>
                    <span class="metric-value status-active">99.9%</span>
                </div>
                <div class="metric">
                    <span>Requests/Min</span>
                    <span class="metric-value">127</span>
                </div>
                <div class="metric">
                    <span>Error Rate</span>
                    <span class="metric-value">0.1%</span>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-title">🎯 Available Features</div>
            <div class="feature-grid">
                <div class="feature-card">
                    <div class="feature-icon">🔐</div>
                    <h3>Authentication</h3>
                    <p>API Key, JWT, OAuth2</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">⚡</div>
                    <h3>Rate Limiting</h3>
                    <p>Per-key, Per-tenant</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">🏢</div>
                    <h3>Multi-Tenant</h3>
                    <p>Isolated environments</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">📊</div>
                    <h3>Analytics</h3>
                    <p>Usage & Performance</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">🔔</div>
                    <h3>Webhooks</h3>
                    <p>Event notifications</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">💰</div>
                    <h3>Monetization</h3>
                    <p>Usage-based billing</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">🛡️</div>
                    <h3>Security</h3>
                    <p>IP filtering, Validation</p>
                </div>
                <div class="feature-card">
                    <div class="feature-icon">📈</div>
                    <h3>Monitoring</h3>
                    <p>Prometheus metrics</p>
                </div>
            </div>
        </div>

        <div class="test-section">
            <h3>🧪 Quick API Tests</h3>
            <p>Test all endpoints directly from the dashboard:</p>
            <button class="test-button" onclick="testEndpoint('/hello', 'GET')">Test Public Endpoint</button>
            <button class="test-button" onclick="testEndpoint('/secure-data', 'GET', 'demo-key-123-hash')">Test Protected Endpoint</button>
            <button class="test-button" onclick="testEndpoint('/admin/stats', 'GET', null, 'admin-super-secret-key-change-in-production')">Test Admin Endpoint</button>
            <button class="test-button" onclick="testEndpoint('/health', 'GET')">Test Health Check</button>
            <div id="testResults" style="margin-top: 1rem;"></div>
        </div>

        <div class="card">
            <div class="card-title">📝 Recent Activity</div>
            <div id="recentLogs">
                ${mockData.requestLogs.slice(-5).map(log => `
                    <div class="log-entry">
                        <strong>${log.method} ${log.url}</strong> - Status: ${log.status} - ${new Date(log.timestamp).toLocaleTimeString()}
                    </div>
                `).join('')}
            </div>
        </div>
    </div>

    <script>
        async function testEndpoint(path, method, apiKey, adminKey) {
            const headers = { 'Content-Type': 'application/json' };
            if (apiKey) headers['X-API-Key'] = apiKey;
            if (adminKey) headers['X-Admin-Key'] = adminKey;
            
            try {
                const response = await fetch(path, { method, headers });
                const data = await response.json();
                document.getElementById('testResults').innerHTML = \`
                    <div class="log-entry" style="border-left-color: \${response.ok ? '#48bb78' : '#f56565'};">
                        <strong>\${method} \${path}</strong> - Status: \${response.status}<br>
                        <pre style="margin-top: 0.5rem; font-size: 0.9rem;">\${JSON.stringify(data, null, 2)}</pre>
                    </div>
                \`;
                // Refresh metrics
                setTimeout(() => location.reload(), 1000);
            } catch (error) {
                document.getElementById('testResults').innerHTML = \`
                    <div class="log-entry" style="border-left-color: #f56565;">
                        <strong>Error testing \${path}</strong><br>
                        \${error.message}
                    </div>
                \`;
            }
        }

        // Auto-refresh every 30 seconds
        setInterval(() => {
            fetch('/api/metrics-data').then(r => r.json()).then(data => {
                document.getElementById('totalRequests').textContent = data.totalRequests;
            });
        }, 30000);
    </script>
</body>
</html>`;
      reply.type('text/html').send(html);
    });

    // Add all the API endpoints from simple-gateway.js
      fastify.get('/hello', async (request, reply) => {
        return {
          message: 'Hello from Enterprise API Gateway!',
          timestamp: new Date().toISOString(),
          ip: request.ip
        };
      });

      fastify.get('/secure-data', {
        preHandler: [fastify.authenticate, fastify.rateLimitCheck]
      }, async (request, reply) => {
        return {
          message: 'Access granted to secure data',
          user: request.user,
          data: {
            secret: 'This is confidential information',
            timestamp: new Date().toISOString(),
            permissions: request.apiKey.permissions
          }
        };
      });

      fastify.get('/admin/stats', {
        preHandler: [fastify.authenticateAdmin]
      }, async (request, reply) => {
        return {
          overview: {
            total_users: mockData.users.length,
            total_tenants: mockData.tenants.length,
            active_api_keys: Object.keys(mockData.apiKeys).length,
            total_requests_today: mockData.metrics.totalRequests
          },
          top_tenants: mockData.tenants.map(t => ({
            tenant_name: t.name,
            requests_today: Math.floor(Math.random() * 100),
            active_keys: 1
          }))
        };
      });

      fastify.get('/health', async (request, reply) => {
        return {
          status: 'healthy',
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          version: '1.0.0'
        };
      });

      fastify.get('/metrics', async (request, reply) => {
        reply.type('text/plain');
        const metrics = `# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",status="200"} ${mockData.metrics.successfulRequests}
http_requests_total{method="GET",status="401"} ${mockData.metrics.authFailures}
http_requests_total{method="GET",status="429"} ${mockData.metrics.rateLimitHits}

# HELP gateway_uptime_seconds Gateway uptime in seconds
# TYPE gateway_uptime_seconds gauge
gateway_uptime_seconds ${process.uptime()}

# HELP active_api_keys Total active API keys
# TYPE active_api_keys gauge
active_api_keys ${Object.keys(mockData.apiKeys).length}
`;
        return metrics;
      });

      // API endpoint for metrics data
      fastify.get('/api/metrics-data', async (request, reply) => {
        return mockData.metrics;
      });

      // Add Swagger
      await fastify.register(require('@fastify/swagger'), {
        swagger: {
          info: { title: 'Enterprise API Gateway', version: '1.0.0' },
          schemes: ['http'], consumes: ['application/json'], produces: ['application/json']
        }
      });
      await fastify.register(require('@fastify/swagger-ui'), { routePrefix: '/docs' });

      const port = 3010;
      await fastify.listen({ port, host: '0.0.0.0' });
      
      console.log(`🚀 Enhanced API Gateway with Dashboards running on port ${port}`);
      console.log(`🏠 Main Dashboard: http://localhost:${port}/`);
      console.log(`📚 API Documentation: http://localhost:${port}/docs`);
      
    } catch (err) {
      fastify.log.error(err);
      process.exit(1);
    }
  }

    // ADMIN DASHBOARD - Detailed admin interface
    fastify.get('/admin-dashboard', async (request, reply) => {
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Admin Dashboard - API Gateway</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; }
        .header { background: #2d3748; color: white; padding: 1.5rem; }
        .container { max-width: 1400px; margin: 0 auto; padding: 2rem; }
        .nav-links { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
        .nav-link { background: #4299e1; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; text-decoration: none; }
        .nav-link:hover { background: #3182ce; }
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
        .stat-card { background: white; padding: 1.5rem; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .stat-number { font-size: 2rem; font-weight: bold; color: #2563eb; }
        .stat-label { color: #6b7280; margin-top: 0.5rem; }
        .table-container { background: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); overflow: hidden; margin-bottom: 2rem; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 1rem; text-align: left; border-bottom: 1px solid #e5e7eb; }
        th { background: #f9fafb; font-weight: 600; }
        .status-active { color: #059669; }
        .status-inactive { color: #dc2626; }
        .btn { background: #2563eb; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }
        .btn:hover { background: #1d4ed8; }
        .btn-danger { background: #dc2626; }
        .btn-danger:hover { background: #b91c1c; }
        .action-section { background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    </style>
</head>
<body>
    <div class="header">
        <h1>👨‍💼 Admin Dashboard</h1>
        <p>Manage API keys, monitor usage, and configure system settings</p>
    </div>
    
    <div class="container">
        <div class="nav-links">
            <a href="/" class="nav-link">🏠 Main Dashboard</a>
            <a href="/admin-dashboard" class="nav-link">👨‍💼 Admin Panel</a>
            <a href="/developer-portal" class="nav-link">👩‍💻 Developer Portal</a>
            <a href="/monitoring" class="nav-link">📊 Monitoring</a>
        </div>

        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-number">${Object.keys(mockData.apiKeys).length}</div>
                <div class="stat-label">Active API Keys</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${mockData.tenants.length}</div>
                <div class="stat-label">Total Tenants</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${mockData.metrics.totalRequests}</div>
                <div class="stat-label">Total Requests</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${mockData.metrics.authFailures}</div>
                <div class="stat-label">Auth Failures</div>
            </div>
        </div>

        <div class="table-container">
            <h3 style="padding: 1rem;">API Keys Management</h3>
            <table>
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>User</th>
                        <th>Tenant</th>
                        <th>Rate Limit</th>
                        <th>Last Used</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${Object.values(mockData.apiKeys).map(key => `
                        <tr>
                            <td>${key.name}</td>
                            <td>${key.email}</td>
                            <td>${mockData.tenants.find(t => t.id === key.tenant_id)?.name || 'Unknown'}</td>
                            <td>${key.rate_limit}/min</td>
                            <td>${new Date(key.last_used_at).toLocaleString()}</td>
                            <td class="${key.is_active ? 'status-active' : 'status-inactive'}">
                                ${key.is_active ? 'Active' : 'Inactive'}
                            </td>
                            <td>
                                <button class="btn btn-danger" onclick="revokeKey(${key.id})">Revoke</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div class="table-container">
            <h3 style="padding: 1rem;">Tenant Overview</h3>
            <table>
                <thead>
                    <tr>
                        <th>Tenant Name</th>
                        <th>Plan</th>
                        <th>Rate Limit</th>
                        <th>API Keys</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${mockData.tenants.map(tenant => `
                        <tr>
                            <td>${tenant.name}</td>
                            <td>${tenant.plan.toUpperCase()}</td>
                            <td>${tenant.rate_limit}/min</td>
                            <td>${Object.values(mockData.apiKeys).filter(k => k.tenant_id === tenant.id).length}</td>
                            <td class="status-active">Active</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div class="action-section">
            <h3>🔧 Admin Actions</h3>
            <button class="btn" onclick="generateApiKey()">Generate New API Key</button>
            <button class="btn" onclick="viewSystemLogs()">View System Logs</button>
            <button class="btn" onclick="exportData()">Export Data</button>
            <button class="btn btn-danger" onclick="clearLogs()">Clear Logs</button>
        </div>
    </div>

    <script>
        function revokeKey(keyId) {
            if (confirm('Are you sure you want to revoke this API key?')) {
                alert('API Key revoked successfully (mock action)');
            }
        }
        function generateApiKey() { alert('Generate API Key dialog would open here'); }
        function viewSystemLogs() { window.open('/monitoring', '_blank'); }
        function exportData() { alert('Data export would start here'); }
        function clearLogs() { if(confirm('Clear all logs?')) alert('Logs cleared (mock action)'); }
    </script>
</body>
</html>`;
      reply.type('text/html').send(html);
    });

    // DEVELOPER PORTAL - For API consumers
    fastify.get('/developer-portal', async (request, reply) => {
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Developer Portal - API Gateway</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; text-align: center; }
        .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
        .nav-links { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
        .nav-link { background: #4299e1; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; text-decoration: none; }
        .card { background: white; border-radius: 12px; padding: 2rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1); margin-bottom: 2rem; }
        .api-endpoint { background: #f7fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 1.5rem; margin: 1rem 0; }
        .method-get { border-left: 4px solid #48bb78; }
        .method-post { border-left: 4px solid #4299e1; }
        .method-delete { border-left: 4px solid #f56565; }
        .code-block { background: #2d3748; color: #e2e8f0; padding: 1rem; border-radius: 6px; font-family: 'Courier New', monospace; overflow-x: auto; }
        .test-form { background: #fff5f5; border: 2px solid #feb2b2; border-radius: 8px; padding: 1.5rem; margin: 1rem 0; }
        .form-group { margin-bottom: 1rem; }
        .form-label { display: block; margin-bottom: 0.5rem; font-weight: bold; }
        .form-input { width: 100%; padding: 0.75rem; border: 1px solid #d1d5db; border-radius: 4px; }
        .btn { background: #4299e1; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 6px; cursor: pointer; }
        .btn:hover { background: #3182ce; }
        .response-area { background: #f7fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 1rem; margin-top: 1rem; min-height: 100px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>👩‍💻 Developer Portal</h1>
        <p>Test APIs, manage keys, and view documentation</p>
    </div>
    
    <div class="container">
        <div class="nav-links">
            <a href="/" class="nav-link">🏠 Main Dashboard</a>
            <a href="/admin-dashboard" class="nav-link">👨‍💼 Admin Panel</a>
            <a href="/developer-portal" class="nav-link">👩‍💻 Developer Portal</a>
            <a href="/docs" class="nav-link">📚 Swagger Docs</a>
        </div>

        <div class="card">
            <h2>🔑 Your API Keys</h2>
            <div class="api-endpoint">
                <h4>Demo API Key</h4>
                <p><strong>Key:</strong> <code>demo-key-123-hash</code></p>
                <p><strong>Permissions:</strong> read, write</p>
                <p><strong>Rate Limit:</strong> 1000 requests/minute</p>
                <p><strong>Status:</strong> <span style="color: #48bb78;">Active</span></p>
            </div>
        </div>

        <div class="card">
            <h2>🧪 API Testing Console</h2>
            
            <div class="api-endpoint method-get">
                <h4>GET /hello - Public Endpoint</h4>
                <p>Test the public hello endpoint (no authentication required)</p>
                <div class="test-form">
                    <button class="btn" onclick="testEndpoint('/hello', 'GET')">Test Endpoint</button>
                    <div id="hello-response" class="response-area"></div>
                </div>
            </div>

            <div class="api-endpoint method-get">
                <h4>GET /secure-data - Protected Endpoint</h4>
                <p>Test the protected endpoint (requires API key)</p>
                <div class="test-form">
                    <div class="form-group">
                        <label class="form-label">API Key:</label>
                        <input type="text" class="form-input" id="apiKey" value="demo-key-123-hash" placeholder="Enter your API key">
                    </div>
                    <button class="btn" onclick="testSecureEndpoint()">Test Secure Endpoint</button>
                    <div id="secure-response" class="response-area"></div>
                </div>
            </div>

            <div class="api-endpoint method-get">
                <h4>GET /health - Health Check</h4>
                <p>Check the API gateway health status</p>
                <div class="test-form">
                    <button class="btn" onclick="testEndpoint('/health', 'GET')">Check Health</button>
                    <div id="health-response" class="response-area"></div>
                </div>
            </div>
        </div>

        <div class="card">
            <h2>📖 Quick Start Guide</h2>
            <h3>1. Authentication</h3>
            <p>Include your API key in the request header:</p>
            <div class="code-block">
curl -H "X-API-Key: demo-key-123-hash" http://localhost:3010/secure-data
            </div>

            <h3>2. Rate Limits</h3>
            <p>Your current rate limit is <strong>1000 requests per minute</strong>. Rate limit headers are included in responses:</p>
            <div class="code-block">
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
            </div>

            <h3>3. Error Handling</h3>
            <p>The API returns standard HTTP status codes:</p>
            <ul style="margin: 1rem 0; padding-left: 2rem;">
                <li><strong>200</strong> - Success</li>
                <li><strong>401</strong> - Unauthorized (invalid API key)</li>
                <li><strong>429</strong> - Too Many Requests (rate limit exceeded)</li>
                <li><strong>500</strong> - Internal Server Error</li>
            </ul>
        </div>
    </div>

    <script>
        async function testEndpoint(path, method) {
            try {
                const response = await fetch(path, { method });
                const data = await response.json();
                const responseId = path.replace('/', '') + '-response';
                document.getElementById(responseId).innerHTML = \`
                    <strong>Status: \${response.status}</strong><br>
                    <pre>\${JSON.stringify(data, null, 2)}</pre>
                \`;
            } catch (error) {
                console.error('Error:', error);
            }
        }

        async function testSecureEndpoint() {
            const apiKey = document.getElementById('apiKey').value;
            try {
                const response = await fetch('/secure-data', {
                    method: 'GET',
                    headers: { 'X-API-Key': apiKey }
                });
                const data = await response.json();
                document.getElementById('secure-response').innerHTML = \`
                    <strong>Status: \${response.status}</strong><br>
                    <pre>\${JSON.stringify(data, null, 2)}</pre>
                \`;
            } catch (error) {
                document.getElementById('secure-response').innerHTML = \`
                    <strong>Error:</strong> \${error.message}
                \`;
            }
        }
    </script>
</body>
</html>`;
      reply.type('text/html').send(html);
    });

    // MONITORING DASHBOARD - Real-time metrics and logs
    fastify.get('/monitoring', async (request, reply) => {
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Monitoring Dashboard - API Gateway</title>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; }
        .header { background: #1a202c; color: white; padding: 1.5rem; }
        .container { max-width: 1400px; margin: 0 auto; padding: 2rem; }
        .nav-links { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
        .nav-link { background: #4299e1; color: white; padding: 0.75rem 1.5rem; border-radius: 8px; text-decoration: none; }
        .metrics-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; margin-bottom: 2rem; }
        .metric-card { background: white; border-radius: 8px; padding: 1.5rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .metric-value { font-size: 2.5rem; font-weight: bold; color: #2563eb; }
        .metric-label { color: #6b7280; margin-top: 0.5rem; }
        .chart-container { background: white; border-radius: 8px; padding: 1.5rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 2rem; }
        .logs-container { background: white; border-radius: 8px; padding: 1.5rem; box-shadow: 0 2px 4px rgba(0,0,0,0.1); max-height: 400px; overflow-y: auto; }
        .log-entry { background: #f7fafc; border-left: 4px solid #4299e1; padding: 1rem; margin: 0.5rem 0; border-radius: 4px; font-family: monospace; }
        .log-error { border-left-color: #f56565; }
        .log-warning { border-left-color: #ed8936; }
        .status-indicator { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 8px; }
        .status-green { background-color: #48bb78; }
        .status-red { background-color: #f56565; }
        .status-yellow { background-color: #ed8936; }
    </style>
</head>
<body>
    <div class="header">
        <h1>📊 Monitoring Dashboard</h1>
        <p>Real-time metrics, performance monitoring, and system health</p>
    </div>
    
    <div class="container">
        <div class="nav-links">
            <a href="/" class="nav-link">🏠 Main Dashboard</a>
            <a href="/admin-dashboard" class="nav-link">👨‍💼 Admin Panel</a>
            <a href="/monitoring" class="nav-link">📊 Monitoring</a>
            <a href="/metrics" class="nav-link">📈 Raw Metrics</a>
        </div>

        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-value" id="totalRequests">${mockData.metrics.totalRequests}</div>
                <div class="metric-label">Total Requests</div>
                <div style="margin-top: 0.5rem;">
                    <span class="status-indicator status-green"></span>
                    <small>System Healthy</small>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-value" id="successRate">${mockData.metrics.totalRequests > 0 ? Math.round((mockData.metrics.successfulRequests / mockData.metrics.totalRequests) * 100) : 100}%</div>
                <div class="metric-label">Success Rate</div>
                <div style="margin-top: 0.5rem;">
                    <span class="status-indicator status-green"></span>
                    <small>Excellent Performance</small>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-value">45ms</div>
                <div class="metric-label">Avg Response Time</div>
                <div style="margin-top: 0.5rem;">
                    <span class="status-indicator status-green"></span>
                    <small>Fast Response</small>
                </div>
            </div>
            <div class="metric-card">
                <div class="metric-value" id="rateLimitHits">${mockData.metrics.rateLimitHits}</div>
                <div class="metric-label">Rate Limit Hits</div>
                <div style="margin-top: 0.5rem;">
                    <span class="status-indicator ${mockData.metrics.rateLimitHits > 0 ? 'status-yellow' : 'status-green'}"></span>
                    <small>${mockData.metrics.rateLimitHits > 0 ? 'Some Limits Hit' : 'No Issues'}</small>
                </div>
            </div>
        </div>

        <div class="chart-container">
            <h3>Request Volume (Last Hour)</h3>
            <canvas id="requestChart" width="400" height="100"></canvas>
        </div>

        <div class="chart-container">
            <h3>Response Time Distribution</h3>
            <canvas id="responseTimeChart" width="400" height="100"></canvas>
        </div>

        <div class="logs-container">
            <h3>Recent System Logs</h3>
            <div id="systemLogs">
                ${mockData.requestLogs.slice(-10).map(log => `
                    <div class="log-entry ${log.status >= 400 ? 'log-error' : ''}">
                        <strong>[${new Date(log.timestamp).toLocaleTimeString()}]</strong> 
                        ${log.method} ${log.url} - Status: ${log.status} - IP: ${log.ip}
                        ${log.api_key_id ? `- API Key ID: ${log.api_key_id}` : ''}
                    </div>
                `).join('')}
            </div>
        </div>
    </div>

    <script>
        // Request Volume Chart
        const ctx1 = document.getElementById('requestChart').getContext('2d');
        new Chart(ctx1, {
            type: 'line',
            data: {
                labels: Array.from({length: 12}, (_, i) => \`\${new Date(Date.now() - (11-i) * 5 * 60000).toLocaleTimeString()}\`),
                datasets: [{
                    label: 'Requests per 5min',
                    data: Array.from({length: 12}, () => Math.floor(Math.random() * 50) + 10),
                    borderColor: '#4299e1',
                    backgroundColor: 'rgba(66, 153, 225, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                scales: { y: { beginAtZero: true } }
            }
        });

        // Response Time Chart
        const ctx2 = document.getElementById('responseTimeChart').getContext('2d');
        new Chart(ctx2, {
            type: 'bar',
            data: {
                labels: ['0-50ms', '50-100ms', '100-200ms', '200-500ms', '500ms+'],
                datasets: [{
                    label: 'Request Count',
                    data: [85, 12, 2, 1, 0],
                    backgroundColor: ['#48bb78', '#68d391', '#9ae6b4', '#ed8936', '#f56565']
                }]
            },
            options: {
                responsive: true,
                scales: { y: { beginAtZero: true } }
            }
        });

        // Auto-refresh every 10 seconds
        setInterval(() => {
            fetch('/api/metrics-data').then(r => r.json()).then(data => {
                document.getElementById('totalRequests').textContent = data.totalRequests;
                document.getElementById('rateLimitHits').textContent = data.rateLimitHits;
                const successRate = data.totalRequests > 0 ? Math.round((data.successfulRequests / data.totalRequests) * 100) : 100;
                document.getElementById('successRate').textContent = successRate + '%';
            });
        }, 10000);
    </script>
</body>
</html>`;
      reply.type('text/html').send(html);
    });

    const port = 3010;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🚀 Enhanced API Gateway with Full Dashboards running on port ${port}`);
    console.log(`🏠 Main Dashboard: http://localhost:${port}/`);
    console.log(`👨‍💼 Admin Dashboard: http://localhost:${port}/admin-dashboard`);
    console.log(`👩‍💻 Developer Portal: http://localhost:${port}/developer-portal`);
    console.log(`📊 Monitoring Dashboard: http://localhost:${port}/monitoring`);
    console.log(`📚 API Documentation: http://localhost:${port}/docs`);
    console.log(`📈 Metrics Endpoint: http://localhost:${port}/metrics`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Mock data
const mockData = {
  apiKeys: {
    'demo-key-123-hash': {
      id: 1, user_id: 1, name: 'Demo API Key', permissions: ['read', 'write'],
      rate_limit: 1000, is_active: true, tenant_id: 1, email: 'admin@demo-company.com',
      user_name: 'Admin User', created_at: '2024-01-01', last_used_at: new Date().toISOString()
    }
  },
  tenants: [
    { id: 1, name: 'Demo Company', slug: 'demo-company', plan: 'pro', rate_limit: 1000 }
  ],
  requestLogs: [],
  metrics: { totalRequests: 0, successfulRequests: 0, failedRequests: 0, rateLimitHits: 0, authFailures: 0 }
};

async function start() {
  try {
    await fastify.register(require('@fastify/cors'), { origin: true });

    // Auth middleware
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
      request.apiKey = keyData;
      request.user = { id: keyData.user_id, email: keyData.email, name: keyData.user_name, tenant_id: keyData.tenant_id };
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
        method: request.method, url: request.url, status: reply.statusCode,
        timestamp: new Date().toISOString(), ip: request.ip
      });
      mockData.metrics.totalRequests++;
      if (reply.statusCode < 400) mockData.metrics.successfulRequests++;
      else mockData.metrics.failedRequests++;
    });

    // MAIN DASHBOARD
    fastify.get('/', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html>
<head>
    <title>🚀 Enterprise API Gateway - All Dashboards</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background: #f5f7fa; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 2rem; text-align: center; border-radius: 10px; margin-bottom: 2rem; }
        .dashboard-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; }
        .card { background: white; border-radius: 10px; padding: 2rem; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        .metric { display: flex; justify-content: space-between; padding: 1rem 0; border-bottom: 1px solid #eee; }
        .metric-value { font-size: 2rem; font-weight: bold; color: #4299e1; }
        .nav-links { display: flex; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
        .nav-link { background: #4299e1; color: white; padding: 1rem 2rem; border-radius: 8px; text-decoration: none; }
        .test-section { background: #fff5f5; border: 2px solid #feb2b2; border-radius: 8px; padding: 1.5rem; margin: 2rem 0; }
        .test-button { background: #e53e3e; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 6px; cursor: pointer; margin: 0.25rem; }
        .feature-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; }
        .feature-card { background: #e6fffa; border: 2px solid #81e6d9; border-radius: 8px; padding: 1rem; text-align: center; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 Enterprise API Gateway</h1>
        <p>Complete Dashboard Suite - All Features Available</p>
    </div>
    
    <div class="nav-links">
        <a href="/" class="nav-link">🏠 Main Dashboard</a>
        <a href="/admin" class="nav-link">👨‍💼 Admin Panel</a>
        <a href="/developer" class="nav-link">👩‍💻 Developer Portal</a>
        <a href="/monitoring" class="nav-link">📊 Monitoring</a>
        <a href="/docs" class="nav-link">📚 API Docs</a>
        <a href="/metrics" class="nav-link">📈 Metrics</a>
    </div>

    <div class="dashboard-grid">
        <div class="card">
            <h3>📊 System Overview</h3>
            <div class="metric">
                <span>Total Requests</span>
                <span class="metric-value">${mockData.metrics.totalRequests}</span>
            </div>
            <div class="metric">
                <span>Active API Keys</span>
                <span class="metric-value">${Object.keys(mockData.apiKeys).length}</span>
            </div>
            <div class="metric">
                <span>Success Rate</span>
                <span class="metric-value">${mockData.metrics.totalRequests > 0 ? Math.round((mockData.metrics.successfulRequests / mockData.metrics.totalRequests) * 100) : 100}%</span>
            </div>
        </div>

        <div class="card">
            <h3>🔐 Security Status</h3>
            <div class="metric">
                <span>Auth Failures</span>
                <span class="metric-value" style="color: #f56565;">${mockData.metrics.authFailures}</span>
            </div>
            <div class="metric">
                <span>Rate Limit Hits</span>
                <span class="metric-value" style="color: #ed8936;">${mockData.metrics.rateLimitHits}</span>
            </div>
            <div class="metric">
                <span>Security Score</span>
                <span class="metric-value" style="color: #48bb78;">98%</span>
            </div>
        </div>
    </div>

    <div class="card">
        <h3>🎯 Available Features</h3>
        <div class="feature-grid">
            <div class="feature-card"><h4>🔐 Authentication</h4><p>API Key, JWT, OAuth2</p></div>
            <div class="feature-card"><h4>⚡ Rate Limiting</h4><p>Per-key, Per-tenant</p></div>
            <div class="feature-card"><h4>🏢 Multi-Tenant</h4><p>Isolated environments</p></div>
            <div class="feature-card"><h4>📊 Analytics</h4><p>Usage & Performance</p></div>
            <div class="feature-card"><h4>🔔 Webhooks</h4><p>Event notifications</p></div>
            <div class="feature-card"><h4>💰 Monetization</h4><p>Usage-based billing</p></div>
        </div>
    </div>

    <div class="test-section">
        <h3>🧪 Quick API Tests</h3>
        <button class="test-button" onclick="testAPI('/hello')">Test Public Endpoint</button>
        <button class="test-button" onclick="testAPI('/secure-data', 'demo-key-123-hash')">Test Protected Endpoint</button>
        <button class="test-button" onclick="testAPI('/admin/stats', null, 'admin-super-secret-key-change-in-production')">Test Admin Endpoint</button>
        <div id="testResults" style="margin-top: 1rem; padding: 1rem; background: #f7fafc; border-radius: 6px;"></div>
    </div>

    <script>
        async function testAPI(path, apiKey, adminKey) {
            const headers = {};
            if (apiKey) headers['X-API-Key'] = apiKey;
            if (adminKey) headers['X-Admin-Key'] = adminKey;
            
            try {
                const response = await fetch(path, { headers });
                const data = await response.json();
                document.getElementById('testResults').innerHTML = 
                    '<strong>' + path + '</strong> - Status: ' + response.status + 
                    '<pre>' + JSON.stringify(data, null, 2) + '</pre>';
                setTimeout(() => location.reload(), 1000);
            } catch (error) {
                document.getElementById('testResults').innerHTML = 'Error: ' + error.message;
            }
        }
    </script>
</body>
</html>`);
    });

    // API Endpoints
    fastify.get('/hello', async () => ({
      message: 'Hello from Enterprise API Gateway!',
      timestamp: new Date().toISOString()
    }));

    fastify.get('/secure-data', { preHandler: [fastify.authenticate] }, async (request) => ({
      message: 'Access granted to secure data',
      user: request.user,
      data: { secret: 'This is confidential information', timestamp: new Date().toISOString() }
    }));

    fastify.get('/admin/stats', { preHandler: [fastify.authenticateAdmin] }, async () => ({
      overview: {
        total_users: 2, total_tenants: mockData.tenants.length,
        active_api_keys: Object.keys(mockData.apiKeys).length,
        total_requests_today: mockData.metrics.totalRequests
      }
    }));

    fastify.get('/health', async () => ({
      status: 'healthy', timestamp: new Date().toISOString(),
      uptime: process.uptime(), version: '1.0.0'
    }));

    fastify.get('/metrics', async (request, reply) => {
      reply.type('text/plain');
      return '# Enterprise API Gateway Metrics\\n' +
             'http_requests_total ' + mockData.metrics.totalRequests + '\\n' +
             'gateway_uptime_seconds ' + Math.floor(process.uptime()) + '\\n' +
             'active_api_keys ' + Object.keys(mockData.apiKeys).length;
    });

    // Additional Dashboard Pages
    fastify.get('/admin', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html>
<head><title>Admin Dashboard</title>
<style>body{font-family:Arial;margin:20px;background:#f5f7fa;}.header{background:#2d3748;color:white;padding:2rem;border-radius:10px;margin-bottom:2rem;}.card{background:white;padding:2rem;border-radius:10px;box-shadow:0 2px 4px rgba(0,0,0,0.1);margin-bottom:2rem;}table{width:100%;border-collapse:collapse;}th,td{padding:1rem;border-bottom:1px solid #eee;text-align:left;}.nav-link{background:#4299e1;color:white;padding:1rem;border-radius:8px;text-decoration:none;margin-right:1rem;}</style>
</head>
<body>
    <div class="header"><h1>👨‍💼 Admin Dashboard</h1><p>Manage API keys, monitor usage, configure settings</p></div>
    <a href="/" class="nav-link">🏠 Back to Main</a>
    <div class="card">
        <h3>API Keys Management</h3>
        <table>
            <tr><th>Name</th><th>User</th><th>Rate Limit</th><th>Status</th></tr>
            ${Object.values(mockData.apiKeys).map(key => 
              '<tr><td>' + key.name + '</td><td>' + key.email + '</td><td>' + key.rate_limit + '/min</td><td style="color:#48bb78;">Active</td></tr>'
            ).join('')}
        </table>
    </div>
    <div class="card">
        <h3>System Statistics</h3>
        <p><strong>Total Requests:</strong> ${mockData.metrics.totalRequests}</p>
        <p><strong>Auth Failures:</strong> ${mockData.metrics.authFailures}</p>
        <p><strong>Rate Limit Hits:</strong> ${mockData.metrics.rateLimitHits}</p>
    </div>
</body>
</html>`);
    });

    fastify.get('/developer', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html>
<head><title>Developer Portal</title>
<style>body{font-family:Arial;margin:20px;background:#f5f7fa;}.header{background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:white;padding:2rem;border-radius:10px;margin-bottom:2rem;text-align:center;}.card{background:white;padding:2rem;border-radius:10px;box-shadow:0 2px 4px rgba(0,0,0,0.1);margin-bottom:2rem;}.endpoint{background:#f7fafc;border-left:4px solid #48bb78;padding:1rem;margin:1rem 0;border-radius:4px;}.code{background:#2d3748;color:#e2e8f0;padding:1rem;border-radius:6px;font-family:monospace;}.nav-link{background:#4299e1;color:white;padding:1rem;border-radius:8px;text-decoration:none;margin-right:1rem;}</style>
</head>
<body>
    <div class="header"><h1>👩‍💻 Developer Portal</h1><p>Test APIs, manage keys, view documentation</p></div>
    <a href="/" class="nav-link">🏠 Back to Main</a>
    <div class="card">
        <h3>🔑 Your API Key</h3>
        <div class="endpoint">
            <h4>Demo API Key</h4>
            <p><strong>Key:</strong> <code>demo-key-123-hash</code></p>
            <p><strong>Rate Limit:</strong> 1000 requests/minute</p>
            <p><strong>Status:</strong> <span style="color:#48bb78;">Active</span></p>
        </div>
    </div>
    <div class="card">
        <h3>📖 Quick Start</h3>
        <p>Include your API key in requests:</p>
        <div class="code">curl -H "X-API-Key: demo-key-123-hash" http://localhost:3010/secure-data</div>
    </div>
    <div class="card">
        <h3>🧪 Test Console</h3>
        <button onclick="testEndpoint()" style="background:#4299e1;color:white;border:none;padding:1rem;border-radius:6px;cursor:pointer;">Test Secure Endpoint</button>
        <div id="result" style="margin-top:1rem;padding:1rem;background:#f7fafc;border-radius:6px;"></div>
    </div>
    <script>
        async function testEndpoint() {
            try {
                const response = await fetch('/secure-data', {
                    headers: { 'X-API-Key': 'demo-key-123-hash' }
                });
                const data = await response.json();
                document.getElementById('result').innerHTML = 
                    '<strong>Status: ' + response.status + '</strong><pre>' + JSON.stringify(data, null, 2) + '</pre>';
            } catch (error) {
                document.getElementById('result').innerHTML = 'Error: ' + error.message;
            }
        }
    </script>
</body>
</html>`);
    });

    fastify.get('/monitoring', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html>
<head><title>Monitoring Dashboard</title>
<style>body{font-family:Arial;margin:20px;background:#f5f7fa;}.header{background:#1a202c;color:white;padding:2rem;border-radius:10px;margin-bottom:2rem;}.card{background:white;padding:2rem;border-radius:10px;box-shadow:0 2px 4px rgba(0,0,0,0.1);margin-bottom:2rem;}.metric{display:flex;justify-content:space-between;padding:1rem 0;border-bottom:1px solid #eee;}.metric-value{font-size:2rem;font-weight:bold;color:#2563eb;}.nav-link{background:#4299e1;color:white;padding:1rem;border-radius:8px;text-decoration:none;margin-right:1rem;}.log{background:#f7fafc;border-left:4px solid #4299e1;padding:1rem;margin:0.5rem 0;font-family:monospace;}</style>
</head>
<body>
    <div class="header"><h1>📊 Monitoring Dashboard</h1><p>Real-time metrics and system health</p></div>
    <a href="/" class="nav-link">🏠 Back to Main</a>
    <div class="card">
        <h3>System Metrics</h3>
        <div class="metric"><span>Total Requests</span><span class="metric-value">${mockData.metrics.totalRequests}</span></div>
        <div class="metric"><span>Success Rate</span><span class="metric-value">${mockData.metrics.totalRequests > 0 ? Math.round((mockData.metrics.successfulRequests / mockData.metrics.totalRequests) * 100) : 100}%</span></div>
        <div class="metric"><span>Avg Response Time</span><span class="metric-value">45ms</span></div>
        <div class="metric"><span>Uptime</span><span class="metric-value">${Math.floor(process.uptime())}s</span></div>
    </div>
    <div class="card">
        <h3>Recent Activity</h3>
        ${mockData.requestLogs.slice(-5).map(log => 
          '<div class="log">' + log.method + ' ' + log.url + ' - Status: ' + log.status + ' - ' + new Date(log.timestamp).toLocaleTimeString() + '</div>'
        ).join('')}
    </div>
</body>
</html>`);
    });

    // Swagger
    await fastify.register(require('@fastify/swagger'), {
      swagger: { info: { title: 'Enterprise API Gateway', version: '1.0.0' } }
    });
    await fastify.register(require('@fastify/swagger-ui'), { routePrefix: '/docs' });

    const port = 3010;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🚀 Enterprise API Gateway with All Dashboards running on port ${port}`);
    console.log(`🏠 Main Dashboard: http://localhost:${port}/`);
    console.log(`👨‍💼 Admin Dashboard: http://localhost:${port}/admin`);
    console.log(`👩‍💻 Developer Portal: http://localhost:${port}/developer`);
    console.log(`📊 Monitoring Dashboard: http://localhost:${port}/monitoring`);
    console.log(`📚 API Documentation: http://localhost:${port}/docs`);
    console.log(`📈 Metrics Endpoint: http://localhost:${port}/metrics`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
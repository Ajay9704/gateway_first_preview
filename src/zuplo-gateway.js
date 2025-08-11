const fastify = require('fastify')({ logger: true });
require('dotenv').config();

// Zuplo-like mock data structure
const zuplo = {
  projects: [
    { id: 1, name: 'Production API', environment: 'production', status: 'active', requests: 15420, uptime: '99.9%' },
    { id: 2, name: 'Staging API', environment: 'staging', status: 'active', requests: 3240, uptime: '99.8%' }
  ],
  routes: [
    { id: 1, path: '/api/v1/users', method: 'GET', handler: 'users.get', auth: true, rateLimit: 1000 },
    { id: 2, path: '/api/v1/orders', method: 'POST', handler: 'orders.create', auth: true, rateLimit: 500 },
    { id: 3, path: '/api/v1/health', method: 'GET', handler: 'health.check', auth: false, rateLimit: 10000 }
  ],
  policies: [
    { id: 1, name: 'API Key Authentication', type: 'auth', enabled: true },
    { id: 2, name: 'Rate Limiting', type: 'rate-limit', enabled: true },
    { id: 3, name: 'CORS', type: 'cors', enabled: true },
    { id: 4, name: 'Request Validation', type: 'validation', enabled: true }
  ],
  apiKeys: {
    'zpka_demo_key_123': {
      id: 1, name: 'Demo Key', environment: 'production', 
      permissions: ['read', 'write'], rateLimit: 1000, 
      created: '2024-01-01', lastUsed: new Date().toISOString()
    }
  },
  analytics: {
    totalRequests: 0, successfulRequests: 0, failedRequests: 0,
    rateLimitHits: 0, authFailures: 0, avgResponseTime: 45
  },
  requestLogs: []
};

async function start() {
  try {
    await fastify.register(require('@fastify/cors'), { origin: true });

    // Zuplo-style authentication
    fastify.decorate('authenticate', async function(request, reply) {
      const apiKey = request.headers['x-api-key'] || request.headers['authorization']?.replace('Bearer ', '');
      if (!apiKey) {
        zuplo.analytics.authFailures++;
        reply.code(401).send({ error: 'Unauthorized', message: 'API key required' });
        return;
      }
      const keyData = zuplo.apiKeys[apiKey];
      if (!keyData) {
        zuplo.analytics.authFailures++;
        reply.code(401).send({ error: 'Unauthorized', message: 'Invalid API key' });
        return;
      }
      keyData.lastUsed = new Date().toISOString();
      request.apiKey = keyData;
    });

    // Request logging
    fastify.addHook('onResponse', async (request, reply) => {
      zuplo.requestLogs.push({
        id: zuplo.requestLogs.length + 1,
        method: request.method, url: request.url, status: reply.statusCode,
        timestamp: new Date().toISOString(), ip: request.ip,
        responseTime: Date.now() - request.startTime
      });
      zuplo.analytics.totalRequests++;
      if (reply.statusCode < 400) zuplo.analytics.successfulRequests++;
      else zuplo.analytics.failedRequests++;
    });

    fastify.addHook('onRequest', async (request, reply) => {
      request.startTime = Date.now();
    });

    // MAIN ZUPLO DASHBOARD
    fastify.get('/', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Zuplo Gateway - API Management Platform</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; 
            background: #0a0a0a; color: #ffffff; line-height: 1.6;
        }
        
        /* Zuplo-style header */
        .header { 
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            padding: 2rem 0; position: relative; overflow: hidden;
        }
        .header::before {
            content: ''; position: absolute; top: 0; left: 0; right: 0; bottom: 0;
            background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="0.5"/></pattern></defs><rect width="100" height="100" fill="url(%23grid)"/></svg>');
        }
        .header-content { 
            max-width: 1200px; margin: 0 auto; padding: 0 2rem; position: relative; z-index: 1;
            display: flex; justify-content: space-between; align-items: center;
        }
        .logo { font-size: 2rem; font-weight: 700; color: white; }
        .nav { display: flex; gap: 2rem; }
        .nav-item { color: rgba(255,255,255,0.9); text-decoration: none; font-weight: 500; }
        .nav-item:hover { color: white; }
        
        /* Main container */
        .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
        
        /* Zuplo-style cards */
        .card { 
            background: #1a1a1a; border: 1px solid #333; border-radius: 12px; 
            padding: 2rem; margin-bottom: 2rem; transition: all 0.3s ease;
        }
        .card:hover { border-color: #6366f1; transform: translateY(-2px); }
        
        /* Dashboard grid */
        .dashboard-grid { 
            display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); 
            gap: 2rem; margin-bottom: 3rem; 
        }
        
        /* Metrics cards */
        .metric-card { 
            background: linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 100%);
            border: 1px solid #333; border-radius: 12px; padding: 2rem;
            text-align: center; transition: all 0.3s ease;
        }
        .metric-card:hover { border-color: #6366f1; }
        .metric-value { 
            font-size: 3rem; font-weight: 700; 
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            -webkit-background-clip: text; -webkit-text-fill-color: transparent;
            margin-bottom: 0.5rem;
        }
        .metric-label { color: #888; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1px; }
        
        /* Sidebar navigation */
        .sidebar { 
            position: fixed; left: 0; top: 0; width: 280px; height: 100vh;
            background: #111; border-right: 1px solid #333; padding: 2rem 0;
            z-index: 1000; transform: translateX(-100%); transition: transform 0.3s ease;
        }
        .sidebar.open { transform: translateX(0); }
        .sidebar-item { 
            display: block; padding: 1rem 2rem; color: #ccc; text-decoration: none;
            border-left: 3px solid transparent; transition: all 0.3s ease;
        }
        .sidebar-item:hover, .sidebar-item.active { 
            color: white; background: #1a1a1a; border-left-color: #6366f1; 
        }
        
        /* Buttons */
        .btn { 
            background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
            color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 8px;
            font-weight: 500; cursor: pointer; transition: all 0.3s ease;
        }
        .btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3); }
        .btn-secondary { background: #333; }
        .btn-secondary:hover { background: #444; }
        
        /* Tables */
        .table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
        .table th, .table td { 
            padding: 1rem; text-align: left; border-bottom: 1px solid #333; 
        }
        .table th { color: #888; font-weight: 500; font-size: 0.9rem; }
        .table tr:hover { background: #1a1a1a; }
        
        /* Status indicators */
        .status { 
            display: inline-flex; align-items: center; gap: 0.5rem;
            padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.8rem;
        }
        .status-active { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
        .status-inactive { background: rgba(239, 68, 68, 0.2); color: #ef4444; }
        
        /* Code blocks */
        .code { 
            background: #0a0a0a; border: 1px solid #333; border-radius: 8px;
            padding: 1rem; font-family: 'Monaco', 'Menlo', monospace; font-size: 0.9rem;
            overflow-x: auto; margin: 1rem 0;
        }
        
        /* Responsive */
        @media (max-width: 768px) {
            .header-content { flex-direction: column; gap: 1rem; }
            .nav { flex-wrap: wrap; justify-content: center; }
            .dashboard-grid { grid-template-columns: 1fr; }
        }
        
        /* Animation */
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .fade-in { animation: fadeInUp 0.6s ease-out; }
    </style>
</head>
<body>
    <!-- Header -->
    <div class="header">
        <div class="header-content">
            <div class="logo">⚡ Zuplo Gateway</div>
            <nav class="nav">
                <a href="/" class="nav-item">Dashboard</a>
                <a href="/routes" class="nav-item">Routes</a>
                <a href="/policies" class="nav-item">Policies</a>
                <a href="/analytics" class="nav-item">Analytics</a>
                <a href="/settings" class="nav-item">Settings</a>
            </nav>
        </div>
    </div>

    <!-- Main Content -->
    <div class="container">
        <!-- Quick Stats -->
        <div class="dashboard-grid fade-in">
            <div class="metric-card">
                <div class="metric-value">${zuplo.analytics.totalRequests}</div>
                <div class="metric-label">Total Requests</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${zuplo.analytics.avgResponseTime}ms</div>
                <div class="metric-label">Avg Response Time</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">99.9%</div>
                <div class="metric-label">Uptime</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${Object.keys(zuplo.apiKeys).length}</div>
                <div class="metric-label">Active Keys</div>
            </div>
        </div>

        <!-- Projects Overview -->
        <div class="card fade-in">
            <h2 style="margin-bottom: 1.5rem; color: #fff;">🚀 API Projects</h2>
            <table class="table">
                <thead>
                    <tr>
                        <th>Project Name</th>
                        <th>Environment</th>
                        <th>Status</th>
                        <th>Requests (24h)</th>
                        <th>Uptime</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${zuplo.projects.map(project => `
                        <tr>
                            <td><strong>${project.name}</strong></td>
                            <td><span style="color: #6366f1;">${project.environment}</span></td>
                            <td><span class="status status-active">● ${project.status}</span></td>
                            <td>${project.requests.toLocaleString()}</td>
                            <td>${project.uptime}</td>
                            <td>
                                <button class="btn" onclick="manageProject(${project.id})">Manage</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <!-- API Routes -->
        <div class="card fade-in">
            <h2 style="margin-bottom: 1.5rem; color: #fff;">🛣️ API Routes</h2>
            <table class="table">
                <thead>
                    <tr>
                        <th>Method</th>
                        <th>Path</th>
                        <th>Handler</th>
                        <th>Auth Required</th>
                        <th>Rate Limit</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${zuplo.routes.map(route => `
                        <tr>
                            <td><span style="background: #22c55e; color: white; padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.8rem;">${route.method}</span></td>
                            <td><code>${route.path}</code></td>
                            <td>${route.handler}</td>
                            <td>${route.auth ? '<span class="status status-active">✓ Required</span>' : '<span class="status status-inactive">✗ None</span>'}</td>
                            <td>${route.rateLimit}/min</td>
                            <td>
                                <button class="btn btn-secondary" onclick="editRoute(${route.id})">Edit</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <!-- Quick Actions -->
        <div class="card fade-in">
            <h2 style="margin-bottom: 1.5rem; color: #fff;">⚡ Quick Actions</h2>
            <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
                <button class="btn" onclick="testAPI()">🧪 Test API</button>
                <button class="btn" onclick="viewLogs()">📊 View Logs</button>
                <button class="btn" onclick="generateKey()">🔑 Generate API Key</button>
                <button class="btn" onclick="deployChanges()">🚀 Deploy Changes</button>
            </div>
        </div>

        <!-- API Testing Console -->
        <div class="card fade-in">
            <h2 style="margin-bottom: 1.5rem; color: #fff;">🧪 API Testing Console</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                <div>
                    <h4 style="margin-bottom: 1rem; color: #ccc;">Request</h4>
                    <select id="method" style="background: #333; color: white; border: 1px solid #555; padding: 0.5rem; border-radius: 4px; margin-bottom: 1rem;">
                        <option>GET</option>
                        <option>POST</option>
                        <option>PUT</option>
                        <option>DELETE</option>
                    </select>
                    <input type="text" id="endpoint" placeholder="/api/v1/users" style="width: 100%; background: #333; color: white; border: 1px solid #555; padding: 0.75rem; border-radius: 4px; margin-bottom: 1rem;">
                    <input type="text" id="apiKeyInput" placeholder="API Key (optional)" style="width: 100%; background: #333; color: white; border: 1px solid #555; padding: 0.75rem; border-radius: 4px; margin-bottom: 1rem;">
                    <button class="btn" onclick="sendRequest()">Send Request</button>
                </div>
                <div>
                    <h4 style="margin-bottom: 1rem; color: #ccc;">Response</h4>
                    <div id="response" class="code" style="min-height: 200px;">
                        Click "Send Request" to see response
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script>
        // API Testing
        async function sendRequest() {
            const method = document.getElementById('method').value;
            const endpoint = document.getElementById('endpoint').value || '/hello';
            const apiKey = document.getElementById('apiKeyInput').value;
            
            const headers = { 'Content-Type': 'application/json' };
            if (apiKey) headers['X-API-Key'] = apiKey;
            
            try {
                const response = await fetch(endpoint, { method, headers });
                const data = await response.json();
                
                document.getElementById('response').innerHTML = 
                    \`<strong>Status:</strong> \${response.status} \${response.statusText}\\n\\n\` +
                    \`<strong>Response:</strong>\\n\${JSON.stringify(data, null, 2)}\`;
            } catch (error) {
                document.getElementById('response').innerHTML = 
                    \`<strong>Error:</strong>\\n\${error.message}\`;
            }
        }

        // Quick Actions
        function manageProject(id) { alert('Opening project management for ID: ' + id); }
        function editRoute(id) { alert('Opening route editor for ID: ' + id); }
        function testAPI() { alert('Opening API testing suite'); }
        function viewLogs() { window.open('/analytics', '_blank'); }
        function generateKey() { alert('Opening API key generator'); }
        function deployChanges() { alert('Deploying changes to production'); }

        // Auto-refresh metrics every 30 seconds
        setInterval(() => {
            fetch('/api/metrics').then(r => r.json()).then(data => {
                // Update metrics if needed
            });
        }, 30000);
    </script>
</body>
</html>`);
    });

    // API ROUTES MANAGEMENT PAGE
    fastify.get('/routes', async (request, reply) => {
      reply.type('text/html').send(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Routes - Zuplo Gateway</title>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Inter', sans-serif; background: #0a0a0a; color: #ffffff; }
        .header { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 1.5rem 0; }
        .header-content { max-width: 1200px; margin: 0 auto; padding: 0 2rem; display: flex; justify-content: space-between; align-items: center; }
        .logo { font-size: 1.5rem; font-weight: 700; color: white; }
        .nav { display: flex; gap: 2rem; }
        .nav-item { color: rgba(255,255,255,0.9); text-decoration: none; font-weight: 500; }
        .nav-item:hover, .nav-item.active { color: white; }
        .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
        .card { background: #1a1a1a; border: 1px solid #333; border-radius: 12px; padding: 2rem; margin-bottom: 2rem; }
        .btn { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 8px; font-weight: 500; cursor: pointer; }
        .btn-secondary { background: #333; }
        .table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
        .table th, .table td { padding: 1rem; text-align: left; border-bottom: 1px solid #333; }
        .table th { color: #888; font-weight: 500; }
        .table tr:hover { background: #1a1a1a; }
        .method-badge { padding: 0.25rem 0.5rem; border-radius: 4px; font-size: 0.8rem; font-weight: 600; }
        .method-get { background: #22c55e; color: white; }
        .method-post { background: #3b82f6; color: white; }
        .method-put { background: #f59e0b; color: white; }
        .method-delete { background: #ef4444; color: white; }
        .status { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.25rem 0.75rem; border-radius: 20px; font-size: 0.8rem; }
        .status-active { background: rgba(34, 197, 94, 0.2); color: #22c55e; }
        .route-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
        .form-group { display: flex; flex-direction: column; }
        .form-label { color: #ccc; margin-bottom: 0.5rem; font-weight: 500; }
        .form-input { background: #333; color: white; border: 1px solid #555; padding: 0.75rem; border-radius: 4px; }
    </style>
</head>
<body>
    <div class="header">
        <div class="header-content">
            <div class="logo">⚡ Zuplo Gateway</div>
            <nav class="nav">
                <a href="/" class="nav-item">Dashboard</a>
                <a href="/routes" class="nav-item active">Routes</a>
                <a href="/policies" class="nav-item">Policies</a>
                <a href="/analytics" class="nav-item">Analytics</a>
                <a href="/settings" class="nav-item">Settings</a>
            </nav>
        </div>
    </div>

    <div class="container">
        <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2rem;">
                <h1>🛣️ API Routes</h1>
                <button class="btn" onclick="addRoute()">+ Add Route</button>
            </div>

            <!-- Add Route Form -->
            <div id="routeForm" style="display: none; margin-bottom: 2rem; padding: 2rem; background: #111; border-radius: 8px;">
                <h3 style="margin-bottom: 1rem;">Add New Route</h3>
                <div class="route-form">
                    <div class="form-group">
                        <label class="form-label">Method</label>
                        <select id="newMethod" class="form-input">
                            <option>GET</option>
                            <option>POST</option>
                            <option>PUT</option>
                            <option>DELETE</option>
                            <option>PATCH</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Path</label>
                        <input type="text" id="newPath" class="form-input" placeholder="/api/v1/resource">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Handler</label>
                        <input type="text" id="newHandler" class="form-input" placeholder="handler.function">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Rate Limit (req/min)</label>
                        <input type="number" id="newRateLimit" class="form-input" value="1000">
                    </div>
                </div>
                <div style="display: flex; gap: 1rem;">
                    <button class="btn" onclick="saveRoute()">Save Route</button>
                    <button class="btn btn-secondary" onclick="cancelRoute()">Cancel</button>
                </div>
            </div>

            <!-- Routes Table -->
            <table class="table">
                <thead>
                    <tr>
                        <th>Method</th>
                        <th>Path</th>
                        <th>Handler</th>
                        <th>Authentication</th>
                        <th>Rate Limit</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${zuplo.routes.map(route => `
                        <tr>
                            <td><span class="method-badge method-${route.method.toLowerCase()}">${route.method}</span></td>
                            <td><code style="background: #333; padding: 0.25rem 0.5rem; border-radius: 4px;">${route.path}</code></td>
                            <td>${route.handler}</td>
                            <td>${route.auth ? '<span class="status status-active">✓ Required</span>' : '<span style="color: #888;">None</span>'}</td>
                            <td>${route.rateLimit}/min</td>
                            <td><span class="status status-active">● Active</span></td>
                            <td>
                                <button class="btn btn-secondary" onclick="editRoute(${route.id})" style="margin-right: 0.5rem;">Edit</button>
                                <button class="btn" style="background: #ef4444;" onclick="deleteRoute(${route.id})">Delete</button>
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <!-- Route Testing -->
        <div class="card">
            <h2 style="margin-bottom: 1.5rem;">🧪 Test Routes</h2>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 2rem;">
                <div>
                    <div class="form-group" style="margin-bottom: 1rem;">
                        <label class="form-label">Select Route</label>
                        <select id="testRoute" class="form-input">
                            ${zuplo.routes.map(route => `<option value="${route.method}:${route.path}">${route.method} ${route.path}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group" style="margin-bottom: 1rem;">
                        <label class="form-label">API Key (if required)</label>
                        <input type="text" id="testApiKey" class="form-input" placeholder="zpka_demo_key_123">
                    </div>
                    <button class="btn" onclick="testRoute()">Test Route</button>
                </div>
                <div>
                    <label class="form-label">Response</label>
                    <div id="testResponse" style="background: #0a0a0a; border: 1px solid #333; border-radius: 8px; padding: 1rem; min-height: 150px; font-family: monospace; font-size: 0.9rem;">
                        Select a route and click "Test Route" to see the response
                    </div>
                </div>
            </div>
        </div>
    </div>

    <script>
        function addRoute() {
            document.getElementById('routeForm').style.display = 'block';
        }

        function cancelRoute() {
            document.getElementById('routeForm').style.display = 'none';
        }

        function saveRoute() {
            const method = document.getElementById('newMethod').value;
            const path = document.getElementById('newPath').value;
            const handler = document.getElementById('newHandler').value;
            const rateLimit = document.getElementById('newRateLimit').value;
            
            if (!path || !handler) {
                alert('Please fill in all required fields');
                return;
            }
            
            alert(\`Route saved: \${method} \${path} -> \${handler}\`);
            cancelRoute();
            // In real implementation, this would make an API call to save the route
        }

        function editRoute(id) {
            alert('Opening route editor for route ID: ' + id);
        }

        function deleteRoute(id) {
            if (confirm('Are you sure you want to delete this route?')) {
                alert('Route deleted (ID: ' + id + ')');
                // In real implementation, this would make an API call to delete the route
            }
        }

        async function testRoute() {
            const routeSelect = document.getElementById('testRoute').value;
            const [method, path] = routeSelect.split(':');
            const apiKey = document.getElementById('testApiKey').value;
            
            const headers = { 'Content-Type': 'application/json' };
            if (apiKey) headers['X-API-Key'] = apiKey;
            
            try {
                const response = await fetch(path, { method, headers });
                const data = await response.json();
                
                document.getElementById('testResponse').innerHTML = 
                    \`Status: \${response.status} \${response.statusText}\\n\\n\` +
                    JSON.stringify(data, null, 2);
            } catch (error) {
                document.getElementById('testResponse').innerHTML = 
                    \`Error: \${error.message}\`;
            }
        }
    </script>
</body>
</html>`);
    });

    // API Endpoints (Zuplo-compatible)
    fastify.get('/hello', async (request, reply) => ({
      message: 'Hello from Zuplo Gateway!',
      timestamp: new Date().toISOString(),
      gateway: 'zuplo-clone'
    }));

    fastify.get('/api/v1/users', { preHandler: [fastify.authenticate] }, async (request, reply) => ({
      users: [
        { id: 1, name: 'John Doe', email: 'john@example.com' },
        { id: 2, name: 'Jane Smith', email: 'jane@example.com' }
      ],
      total: 2,
      authenticated: true
    }));

    fastify.get('/api/v1/health', async (request, reply) => ({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0'
    }));

    fastify.get('/api/metrics', async (request, reply) => zuplo.analytics);

    // Continue with more pages...
    const port = 3010;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`⚡ Zuplo Gateway Clone running on port ${port}`);
    console.log(`🏠 Dashboard: http://localhost:${port}/`);
    console.log(`🛣️ Routes: http://localhost:${port}/routes`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
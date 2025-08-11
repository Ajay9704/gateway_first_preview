async function adminRoutes(fastify, options) {
  
  // Dashboard home page
  fastify.get('/', async (request, reply) => {
    const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>API Gateway Admin Dashboard</title>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; }
            .header { background: #2563eb; color: white; padding: 1rem 2rem; }
            .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
            .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
            .stat-card { background: white; padding: 1.5rem; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
            .stat-number { font-size: 2rem; font-weight: bold; color: #2563eb; }
            .stat-label { color: #6b7280; margin-top: 0.5rem; }
            .chart-container { background: white; padding: 1.5rem; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin-bottom: 2rem; }
            .table-container { background: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); overflow: hidden; }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 1rem; text-align: left; border-bottom: 1px solid #e5e7eb; }
            th { background: #f9fafb; font-weight: 600; }
            .status-active { color: #059669; }
            .status-inactive { color: #dc2626; }
            .btn { background: #2563eb; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }
            .btn:hover { background: #1d4ed8; }
            .btn-danger { background: #dc2626; }
            .btn-danger:hover { background: #b91c1c; }
        </style>
    </head>
    <body>
        <div class="header">
            <h1>🚀 API Gateway Admin Dashboard</h1>
        </div>
        
        <div class="container">
            <div class="stats-grid" id="stats-grid">
                <!-- Stats will be loaded here -->
            </div>
            
            <div class="chart-container">
                <h3>Request Volume (Last 24 Hours)</h3>
                <canvas id="requestChart" width="400" height="100"></canvas>
            </div>
            
            <div class="table-container">
                <h3 style="padding: 1rem;">Active API Keys</h3>
                <table id="api-keys-table">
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
                    <tbody id="api-keys-body">
                        <!-- API keys will be loaded here -->
                    </tbody>
                </table>
            </div>
        </div>

        <script>
            // Load dashboard data
            async function loadDashboard() {
                try {
                    // Load stats
                    const statsResponse = await fetch('/api/stats');
                    const stats = await statsResponse.json();
                    
                    document.getElementById('stats-grid').innerHTML = \`
                        <div class="stat-card">
                            <div class="stat-number">\${stats.total_requests}</div>
                            <div class="stat-label">Total Requests Today</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">\${stats.active_keys}</div>
                            <div class="stat-label">Active API Keys</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">\${stats.total_tenants}</div>
                            <div class="stat-label">Total Tenants</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-number">\${stats.avg_response_time}ms</div>
                            <div class="stat-label">Avg Response Time</div>
                        </div>
                    \`;

                    // Load API keys
                    const keysResponse = await fetch('/api/keys');
                    const keys = await keysResponse.json();
                    
                    const tbody = document.getElementById('api-keys-body');
                    tbody.innerHTML = keys.map(key => \`
                        <tr>
                            <td>\${key.name}</td>
                            <td>\${key.user_email}</td>
                            <td>Tenant \${key.tenant_id}</td>
                            <td>\${key.rate_limit}/min</td>
                            <td>\${key.last_used_at ? new Date(key.last_used_at).toLocaleDateString() : 'Never'}</td>
                            <td class="\${key.is_active ? 'status-active' : 'status-inactive'}">
                                \${key.is_active ? 'Active' : 'Inactive'}
                            </td>
                            <td>
                                <button class="btn btn-danger" onclick="revokeKey(\${key.id})">Revoke</button>
                            </td>
                        </tr>
                    \`).join('');

                    // Load chart data
                    const chartResponse = await fetch('/api/chart-data');
                    const chartData = await chartResponse.json();
                    
                    const ctx = document.getElementById('requestChart').getContext('2d');
                    new Chart(ctx, {
                        type: 'line',
                        data: {
                            labels: chartData.labels,
                            datasets: [{
                                label: 'Requests',
                                data: chartData.data,
                                borderColor: '#2563eb',
                                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                                tension: 0.4
                            }]
                        },
                        options: {
                            responsive: true,
                            scales: {
                                y: {
                                    beginAtZero: true
                                }
                            }
                        }
                    });

                } catch (error) {
                    console.error('Failed to load dashboard:', error);
                }
            }

            async function revokeKey(keyId) {
                if (confirm('Are you sure you want to revoke this API key?')) {
                    try {
                        await fetch(\`/api/keys/\${keyId}\`, { method: 'DELETE' });
                        loadDashboard(); // Reload data
                    } catch (error) {
                        alert('Failed to revoke key');
                    }
                }
            }

            // Load dashboard on page load
            loadDashboard();
            
            // Refresh every 30 seconds
            setInterval(loadDashboard, 30000);
        </script>
    </body>
    </html>
    `;
    
    reply.type('text/html').send(html);
  });

  // API endpoints for dashboard data
  fastify.get('/api/stats', async (request, reply) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const [requestsResult, keysResult, tenantsResult, avgTimeResult] = await Promise.all([
        fastify.db.pool.query('SELECT COUNT(*) as count FROM request_logs WHERE DATE(created_at) = $1', [today]),
        fastify.db.pool.query('SELECT COUNT(*) as count FROM api_keys WHERE is_active = true'),
        fastify.db.pool.query('SELECT COUNT(*) as count FROM tenants'),
        fastify.db.pool.query('SELECT AVG(response_time) as avg_time FROM request_logs WHERE DATE(created_at) = $1', [today])
      ]);

      return {
        total_requests: parseInt(requestsResult.rows[0].count),
        active_keys: parseInt(keysResult.rows[0].count),
        total_tenants: parseInt(tenantsResult.rows[0].count),
        avg_response_time: Math.round(parseFloat(avgTimeResult.rows[0].avg_time || 0))
      };
    } catch (error) {
      fastify.log.error('Failed to get stats:', error);
      return { total_requests: 0, active_keys: 0, total_tenants: 0, avg_response_time: 0 };
    }
  });

  fastify.get('/api/keys', async (request, reply) => {
    try {
      const result = await fastify.db.pool.query(`
        SELECT ak.id, ak.name, ak.rate_limit, ak.is_active, ak.last_used_at, ak.created_at,
               u.email as user_email, u.tenant_id
        FROM api_keys ak
        JOIN users u ON ak.user_id = u.id
        ORDER BY ak.created_at DESC
        LIMIT 50
      `);
      
      return result.rows;
    } catch (error) {
      fastify.log.error('Failed to get keys:', error);
      return [];
    }
  });

  fastify.delete('/api/keys/:keyId', async (request, reply) => {
    try {
      await fastify.db.pool.query('UPDATE api_keys SET is_active = false WHERE id = $1', [request.params.keyId]);
      return { success: true };
    } catch (error) {
      fastify.log.error('Failed to revoke key:', error);
      reply.code(500).send({ error: 'Failed to revoke key' });
    }
  });

  fastify.get('/api/chart-data', async (request, reply) => {
    try {
      const result = await fastify.db.pool.query(`
        SELECT 
          DATE_TRUNC('hour', created_at) as hour,
          COUNT(*) as requests
        FROM request_logs 
        WHERE created_at >= NOW() - INTERVAL '24 hours'
        GROUP BY hour
        ORDER BY hour
      `);

      const labels = result.rows.map(row => new Date(row.hour).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }));
      const data = result.rows.map(row => parseInt(row.requests));

      return { labels, data };
    } catch (error) {
      fastify.log.error('Failed to get chart data:', error);
      return { labels: [], data: [] };
    }
  });

}

module.exports = adminRoutes;
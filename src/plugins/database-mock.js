const fp = require('fastify-plugin');

async function mockDatabasePlugin(fastify, options) {
  // Mock database for development/testing
  const mockData = {
    users: [
      { id: 1, email: 'admin@demo-company.com', name: 'Admin User', tenant_id: 1 },
      { id: 2, email: 'dev@startup-inc.com', name: 'Developer User', tenant_id: 2 }
    ],
    apiKeys: [
      {
        id: 1,
        user_id: 1,
        key_hash: 'demo-key-123-hash',
        name: 'Demo API Key',
        permissions: '["read", "write"]',
        rate_limit: 1000,
        is_active: true,
        tenant_id: 1,
        email: 'admin@demo-company.com',
        user_name: 'Admin User'
      }
    ],
    requestLogs: [],
    tenants: [
      { id: 1, name: 'Demo Company', slug: 'demo-company', plan: 'pro' },
      { id: 2, name: 'Startup Inc', slug: 'startup-inc', plan: 'free' }
    ]
  };

  // Add to fastify instance
  fastify.decorate('db', {
    pool: {
      query: async (query, params) => {
        // Mock query responses
        if (query.includes('SELECT NOW()')) {
          return { rows: [{ now: new Date() }] };
        }
        if (query.includes('COUNT(*)')) {
          return { rows: [{ count: mockData.requestLogs.length.toString() }] };
        }
        if (query.includes('api_keys') && query.includes('SELECT')) {
          return { rows: mockData.apiKeys };
        }
        if (query.includes('users') && query.includes('SELECT')) {
          return { rows: mockData.users };
        }
        if (query.includes('tenants') && query.includes('SELECT')) {
          return { rows: mockData.tenants };
        }
        if (query.includes('INSERT INTO api_keys')) {
          const newKey = {
            id: mockData.apiKeys.length + 1,
            user_id: params[0],
            key_hash: params[1],
            name: params[2],
            permissions: params[3],
            rate_limit: params[4],
            is_active: true,
            created_at: new Date()
          };
          mockData.apiKeys.push(newKey);
          return { rows: [newKey] };
        }
        if (query.includes('UPDATE api_keys')) {
          return { rows: [] };
        }
        return { rows: [] };
      }
    },
    
    // User management
    async createUser(userData) {
      const newUser = {
        id: mockData.users.length + 1,
        ...userData,
        created_at: new Date()
      };
      mockData.users.push(newUser);
      return newUser;
    },

    async getUserById(id) {
      return mockData.users.find(u => u.id === id);
    },

    // API Key management
    async createApiKey(keyData) {
      const newKey = {
        id: mockData.apiKeys.length + 1,
        ...keyData,
        is_active: true,
        created_at: new Date()
      };
      mockData.apiKeys.push(newKey);
      return newKey;
    },

    async getApiKeyByHash(keyHash) {
      return mockData.apiKeys.find(k => k.key_hash === keyHash);
    },

    // Usage logging
    async logRequest(logData) {
      mockData.requestLogs.push({
        id: mockData.requestLogs.length + 1,
        ...logData,
        created_at: new Date()
      });
    },

    // Rate limiting
    async getRateLimitData(keyId, window) {
      const recentLogs = mockData.requestLogs.filter(log => 
        log.api_key_id === keyId && 
        new Date(log.created_at) > new Date(Date.now() - window * 1000)
      );
      return recentLogs.length;
    },

    // Usage analytics
    async getUsageStats(tenantId, startDate, endDate) {
      const logs = mockData.requestLogs.filter(log => 
        log.tenant_id === tenantId &&
        new Date(log.created_at) >= new Date(startDate) &&
        new Date(log.created_at) <= new Date(endDate)
      );
      
      return [{
        date: new Date().toISOString().split('T')[0],
        requests: logs.length.toString(),
        avg_response_time: '150',
        errors: '0'
      }];
    }
  });

  fastify.log.info('Mock database plugin registered successfully');
}

module.exports = fp(mockDatabasePlugin);
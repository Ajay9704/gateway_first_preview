#!/usr/bin/env node

// Database seeding script for development and testing
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
require('dotenv').config();

class DatabaseSeeder {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async seed() {
    try {
      console.log('Starting database seeding...\n');

      // Clear existing data (in reverse order of dependencies)
      await this.clearData();

      // Seed data
      await this.seedBillingPlans();
      await this.seedTenants();
      await this.seedEnvironments();
      await this.seedUsers();
      await this.seedApiKeys();
      await this.seedRoutes();
      await this.seedPolicies();
      await this.seedWebhooks();
      await this.seedSampleLogs();

      console.log('\n✓ Database seeding completed successfully');

    } catch (error) {
      console.error('\n✗ Database seeding failed:', error.message);
      throw error;
    } finally {
      await this.pool.end();
    }
  }

  async clearData() {
    console.log('Clearing existing data...');
    
    const tables = [
      'request_logs',
      'webhook_deliveries',
      'webhooks',
      'routes',
      'policies',
      'api_keys',
      'sessions',
      'audit_logs',
      'usage_billing',
      'subscriptions',
      'users',
      'environments',
      'tenants'
    ];

    for (const table of tables) {
      await this.pool.query(`DELETE FROM ${table} WHERE id > 0`);
    }

    console.log('✓ Existing data cleared');
  }

  async seedBillingPlans() {
    console.log('Seeding billing plans...');

    const plans = [
      {
        name: 'Free',
        slug: 'free',
        description: 'Free tier with basic features',
        price_cents: 0,
        billing_interval: 'monthly',
        request_limit: 1000,
        features: JSON.stringify(['basic_analytics', 'api_keys', '1_environment'])
      },
      {
        name: 'Pro',
        slug: 'pro',
        description: 'Professional tier with advanced features',
        price_cents: 2900,
        billing_interval: 'monthly',
        request_limit: 10000,
        features: JSON.stringify(['advanced_analytics', 'custom_domains', 'webhooks', 'priority_support', '3_environments'])
      },
      {
        name: 'Enterprise',
        slug: 'enterprise',
        description: 'Enterprise tier with all features',
        price_cents: 9900,
        billing_interval: 'monthly',
        request_limit: 100000,
        features: JSON.stringify(['all_features', 'dedicated_support', 'sla', 'custom_integrations', 'unlimited_environments'])
      }
    ];

    for (const plan of plans) {
      await this.pool.query(`
        INSERT INTO billing_plans (name, slug, description, price_cents, billing_interval, request_limit, features)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          price_cents = EXCLUDED.price_cents,
          request_limit = EXCLUDED.request_limit,
          features = EXCLUDED.features
      `, [plan.name, plan.slug, plan.description, plan.price_cents, plan.billing_interval, plan.request_limit, plan.features]);
    }

    console.log('✓ Billing plans seeded');
  }

  async seedTenants() {
    console.log('Seeding tenants...');

    const tenants = [
      {
        name: 'Acme Corporation',
        slug: 'acme-corp',
        plan: 'enterprise',
        rate_limit_per_minute: 5000,
        settings: JSON.stringify({
          custom_domain: 'api.acme.com',
          webhook_retries: 3,
          analytics_retention_days: 90
        }),
        billing_email: 'billing@acme.com'
      },
      {
        name: 'TechStart Inc',
        slug: 'techstart',
        plan: 'pro',
        rate_limit_per_minute: 1000,
        settings: JSON.stringify({
          webhook_retries: 2,
          analytics_retention_days: 30
        }),
        billing_email: 'admin@techstart.io'
      },
      {
        name: 'DevShop',
        slug: 'devshop',
        plan: 'free',
        rate_limit_per_minute: 100,
        settings: JSON.stringify({
          analytics_retention_days: 7
        }),
        billing_email: 'contact@devshop.dev'
      }
    ];

    for (const tenant of tenants) {
      await this.pool.query(`
        INSERT INTO tenants (name, slug, plan, rate_limit_per_minute, settings, billing_email, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      `, [tenant.name, tenant.slug, tenant.plan, tenant.rate_limit_per_minute, tenant.settings, tenant.billing_email]);
    }

    console.log('✓ Tenants seeded');
  }

  async seedEnvironments() {
    console.log('Seeding environments...');

    const tenants = await this.pool.query('SELECT id FROM tenants');
    
    const environments = ['production', 'staging', 'development'];
    const envDescriptions = {
      production: 'Production environment',
      staging: 'Staging environment for testing',
      development: 'Development environment'
    };

    for (const tenant of tenants.rows) {
      for (const env of environments) {
        await this.pool.query(`
          INSERT INTO environments (tenant_id, name, slug, description, settings, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
          ON CONFLICT (tenant_id, slug) DO NOTHING
        `, [
          tenant.id,
          env.charAt(0).toUpperCase() + env.slice(1),
          env,
          envDescriptions[env],
          JSON.stringify({ base_url: `https://${env}.api.example.com` })
        ]);
      }
    }

    console.log('✓ Environments seeded');
  }

  async seedUsers() {
    console.log('Seeding users...');

    const tenants = await this.pool.query('SELECT id, slug FROM tenants');
    const passwordHash = await bcrypt.hash('password123', 10);

    const users = [
      // Super Admin for dashboard
      {
        email: 'admin@gateway.com',
        name: 'Super Admin',
        role: 'admin',
        tenant_slug: 'acme-corp'
      },
      {
        email: 'test@admin.com',
        name: 'Test Admin',
        role: 'admin',
        tenant_slug: 'acme-corp'
      },
      // Acme Corporation users
      {
        email: 'admin@acme.com',
        name: 'John Admin',
        role: 'admin',
        tenant_slug: 'acme-corp'
      },
      {
        email: 'dev@acme.com',
        name: 'Jane Developer',
        role: 'developer',
        tenant_slug: 'acme-corp'
      },
      // TechStart users
      {
        email: 'owner@techstart.io',
        name: 'Mike Owner',
        role: 'admin',
        tenant_slug: 'techstart'
      },
      {
        email: 'api@techstart.io',
        name: 'Sarah API Manager',
        role: 'user',
        tenant_slug: 'techstart'
      },
      // DevShop users
      {
        email: 'solo@devshop.dev',
        name: 'Alex Solo',
        role: 'admin',
        tenant_slug: 'devshop'
      }
    ];

    for (const user of users) {
      const tenant = tenants.rows.find(t => t.slug === user.tenant_slug);
      if (tenant) {
        await this.pool.query(`
          INSERT INTO users (email, name, tenant_id, password_hash, role, email_verified, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, true, NOW(), NOW())
        `, [user.email, user.name, tenant.id, passwordHash, user.role]);
      }
    }

    console.log('✓ Users seeded');
  }

  async seedApiKeys() {
    console.log('Seeding API keys...');

    const users = await this.pool.query(`
      SELECT u.id, u.name, u.tenant_id, t.slug as tenant_slug 
      FROM users u 
      JOIN tenants t ON u.tenant_id = t.id
    `);

    for (const user of users.rows) {
      // Create production API key
      const prodKeyHash = crypto.createHash('sha256').update(`${user.tenant_slug}-prod-${user.id}`).digest('hex');
      await this.pool.query(`
        INSERT INTO api_keys (
          user_id, tenant_id, key_hash, name, permissions, rate_limit, 
          ip_whitelist, environment, scopes, quota_limit, quota_period, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
      `, [
        user.id,
        user.tenant_id,
        prodKeyHash,
        `${user.name} - Production`,
        JSON.stringify(['read', 'write']),
        1000,
        JSON.stringify([]),
        'production',
        JSON.stringify(['api:read', 'api:write']),
        10000,
        'monthly'
      ]);

      // Create staging API key
      const stagingKeyHash = crypto.createHash('sha256').update(`${user.tenant_slug}-staging-${user.id}`).digest('hex');
      await this.pool.query(`
        INSERT INTO api_keys (
          user_id, tenant_id, key_hash, name, permissions, rate_limit, 
          ip_whitelist, environment, scopes, quota_limit, quota_period, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
      `, [
        user.id,
        user.tenant_id,
        stagingKeyHash,
        `${user.name} - Staging`,
        JSON.stringify(['read', 'write', 'test']),
        2000,
        JSON.stringify([]),
        'staging',
        JSON.stringify(['api:read', 'api:write', 'api:test']),
        50000,
        'monthly'
      ]);
    }

    console.log('✓ API keys seeded');
  }

  async seedRoutes() {
    console.log('Seeding routes...');

    const tenants = await this.pool.query('SELECT id FROM tenants');
    const users = await this.pool.query('SELECT id, tenant_id FROM users WHERE role = $1', ['admin']);

    const routes = [
      {
        path: '/api/v1/users',
        method: 'GET',
        target_url: 'https://jsonplaceholder.typicode.com/users',
        auth_required: true,
        rate_limit: 100,
        timeout: 5000
      },
      {
        path: '/api/v1/posts',
        method: 'GET',
        target_url: 'https://jsonplaceholder.typicode.com/posts',
        auth_required: true,
        rate_limit: 200,
        timeout: 5000
      },
      {
        path: '/api/v1/posts',
        method: 'POST',
        target_url: 'https://jsonplaceholder.typicode.com/posts',
        auth_required: true,
        rate_limit: 50,
        timeout: 10000
      },
      {
        path: '/public/health',
        method: 'GET',
        target_url: 'https://httpbin.org/status/200',
        auth_required: false,
        rate_limit: 1000,
        timeout: 3000
      }
    ];

    for (const tenant of tenants.rows) {
      const adminUser = users.rows.find(u => u.tenant_id === tenant.id);
      
      for (const route of routes) {
        // Create route for production environment
        await this.pool.query(`
          INSERT INTO routes (
            tenant_id, path, method, target_url, auth_required, rate_limit,
            timeout, policies, environment, version, created_by, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
        `, [
          tenant.id,
          route.path,
          route.method,
          route.target_url,
          route.auth_required,
          route.rate_limit,
          route.timeout,
          JSON.stringify([]),
          'production',
          '1.0.0',
          adminUser?.id
        ]);

        // Create route for staging environment with higher rate limits
        await this.pool.query(`
          INSERT INTO routes (
            tenant_id, path, method, target_url, auth_required, rate_limit,
            timeout, policies, environment, version, created_by, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
        `, [
          tenant.id,
          route.path,
          route.method,
          route.target_url,
          route.auth_required,
          route.rate_limit * 2,
          route.timeout,
          JSON.stringify([]),
          'staging',
          '1.0.0',
          adminUser?.id
        ]);
      }
    }

    console.log('✓ Routes seeded');
  }

  async seedPolicies() {
    console.log('Seeding policies...');

    const tenants = await this.pool.query('SELECT id FROM tenants');
    const users = await this.pool.query('SELECT id, tenant_id FROM users WHERE role = $1', ['admin']);

    const policies = [
      {
        name: 'IP Whitelist',
        description: 'Allow requests only from whitelisted IP addresses',
        code: `
          export default async function ipWhitelist(request, context, options) {
            const clientIP = request.ip;
            const allowedIPs = options.allowedIPs || [];
            
            if (allowedIPs.length > 0 && !allowedIPs.includes(clientIP)) {
              return new Response('Access denied from this IP address', { status: 403 });
            }
            
            return request;
          }
        `,
        language: 'javascript',
        version: '1.0.0'
      },
      {
        name: 'Request Logger',
        description: 'Log all incoming requests with detailed information',
        code: `
          export default async function requestLogger(request, context, options) {
            const logData = {
              timestamp: new Date().toISOString(),
              method: request.method,
              url: request.url,
              headers: Object.fromEntries(request.headers.entries()),
              userAgent: request.headers.get('user-agent'),
              ip: request.ip
            };
            
            console.log('Request Log:', JSON.stringify(logData, null, 2));
            
            return request;
          }
        `,
        language: 'javascript',
        version: '1.0.0'
      },
      {
        name: 'Response Transformer',
        description: 'Transform response data format',
        code: `
          export default async function responseTransformer(request, context, options) {
            // This policy runs after the upstream response
            const response = context.response;
            
            if (response.headers.get('content-type')?.includes('application/json')) {
              const data = await response.json();
              const transformedData = {
                success: true,
                data: data,
                timestamp: new Date().toISOString(),
                requestId: context.requestId
              };
              
              return new Response(JSON.stringify(transformedData), {
                status: response.status,
                headers: {
                  'Content-Type': 'application/json',
                  'X-Transformed': 'true'
                }
              });
            }
            
            return response;
          }
        `,
        language: 'javascript',
        version: '1.0.0'
      }
    ];

    for (const tenant of tenants.rows) {
      const adminUser = users.rows.find(u => u.tenant_id === tenant.id);
      
      for (const policy of policies) {
        await this.pool.query(`
          INSERT INTO policies (
            tenant_id, name, description, code, language, version, created_by, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        `, [
          tenant.id,
          policy.name,
          policy.description,
          policy.code,
          policy.language,
          policy.version,
          adminUser?.id
        ]);
      }
    }

    console.log('✓ Policies seeded');
  }

  async seedWebhooks() {
    console.log('Seeding webhooks...');

    const tenants = await this.pool.query('SELECT id, slug FROM tenants');

    for (const tenant of tenants.rows) {
      await this.pool.query(`
        INSERT INTO webhooks (tenant_id, url, events, secret, created_at)
        VALUES ($1, $2, $3, $4, NOW())
      `, [
        tenant.id,
        `https://webhook.site/${tenant.slug}`,
        ['api_key.created', 'request.error', 'billing.invoice_created'],
        crypto.randomBytes(32).toString('hex')
      ]);
    }

    console.log('✓ Webhooks seeded');
  }

  async seedSampleLogs() {
    console.log('Seeding sample request logs...');

    const apiKeys = await this.pool.query(`
      SELECT ak.id, ak.tenant_id 
      FROM api_keys ak 
      WHERE ak.environment = 'production'
      LIMIT 10
    `);

    const endpoints = ['/api/v1/users', '/api/v1/posts', '/public/health'];
    const methods = ['GET', 'POST'];
    const statusCodes = [200, 201, 400, 404, 500];
    const userAgents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'curl/7.68.0',
      'PostmanRuntime/7.29.2',
      'axios/1.6.2'
    ];

    // Generate logs for the past 30 days
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    for (let i = 0; i < 1000; i++) {
      const apiKey = apiKeys.rows[Math.floor(Math.random() * apiKeys.rows.length)];
      const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];
      const method = methods[Math.floor(Math.random() * methods.length)];
      const statusCode = statusCodes[Math.floor(Math.random() * statusCodes.length)];
      const userAgent = userAgents[Math.floor(Math.random() * userAgents.length)];
      
      // Random timestamp within the last 30 days
      const randomTime = new Date(
        thirtyDaysAgo.getTime() + Math.random() * (now.getTime() - thirtyDaysAgo.getTime())
      );

      await this.pool.query(`
        INSERT INTO request_logs (
          api_key_id, tenant_id, request_id, endpoint, method, status_code,
          response_time, ip_address, user_agent, request_size, response_size,
          cache_hit, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      `, [
        apiKey.id,
        apiKey.tenant_id,
        crypto.randomUUID(),
        endpoint,
        method,
        statusCode,
        Math.floor(Math.random() * 2000) + 50, // 50-2050ms response time
        `192.168.1.${Math.floor(Math.random() * 255)}`,
        userAgent,
        Math.floor(Math.random() * 5000) + 100, // 100-5100 bytes request
        Math.floor(Math.random() * 50000) + 500, // 500-50500 bytes response
        Math.random() < 0.1, // 10% cache hit rate
        randomTime
      ]);
    }

    console.log('✓ Sample request logs seeded');
  }
}

// CLI interface
async function main() {
  const seeder = new DatabaseSeeder();
  await seeder.seed();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = DatabaseSeeder;
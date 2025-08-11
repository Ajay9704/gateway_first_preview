#!/usr/bin/env node

const { Pool } = require('pg');
const bcrypt = require('bcrypt');

class ProductionSeeder {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async createDefaultTenant() {
    const client = await this.pool.connect();
    try {
      // Check if default tenant exists
      const existingTenant = await client.query(
        'SELECT id FROM tenants WHERE slug = $1',
        ['default']
      );

      if (existingTenant.rows.length > 0) {
        console.log('✓ Default tenant already exists');
        return existingTenant.rows[0].id;
      }

      // Create default tenant
      const result = await client.query(`
        INSERT INTO tenants (name, slug, plan, settings)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `, [
        'Default Organization',
        'default',
        'enterprise',
        JSON.stringify({
          features: {
            analytics: true,
            webhooks: true,
            customPolicies: true,
            multiEnvironment: true
          },
          limits: {
            apiKeys: 1000,
            requestsPerMonth: 10000000,
            environments: 5
          }
        })
      ]);

      console.log('✓ Created default tenant');
      return result.rows[0].id;
    } finally {
      client.release();
    }
  }

  async createAdminUser(tenantId) {
    const client = await this.pool.connect();
    try {
      // Check if admin user exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1',
        ['admin@gateway.local']
      );

      if (existingUser.rows.length > 0) {
        console.log('✓ Admin user already exists');
        return existingUser.rows[0].id;
      }

      // Create admin user
      const adminPassword = process.env.ADMIN_PASSWORD || 'admin123!';
      const hashedPassword = await bcrypt.hash(adminPassword, 12);

      const result = await client.query(`
        INSERT INTO users (email, name, password_hash, tenant_id, role, settings)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
      `, [
        'admin@gateway.local',
        'System Administrator',
        hashedPassword,
        tenantId,
        'admin',
        JSON.stringify({
          preferences: {
            theme: 'light',
            notifications: true,
            timezone: 'UTC'
          },
          permissions: ['*']
        })
      ]);

      console.log('✓ Created admin user (admin@gateway.local)');
      if (!process.env.ADMIN_PASSWORD) {
        console.log('⚠️  Default password: admin123! (change immediately!)');
      }
      
      return result.rows[0].id;
    } finally {
      client.release();
    }
  }

  async createDefaultEnvironments(tenantId) {
    const client = await this.pool.connect();
    try {
      const environments = [
        {
          name: 'Development',
          slug: 'development',
          description: 'Development environment for testing',
          config: {
            rateLimit: { default: 1000 },
            auth: { required: false },
            logging: { level: 'debug' }
          }
        },
        {
          name: 'Staging',
          slug: 'staging',
          description: 'Staging environment for pre-production testing',
          config: {
            rateLimit: { default: 5000 },
            auth: { required: true },
            logging: { level: 'info' }
          }
        },
        {
          name: 'Production',
          slug: 'production',
          description: 'Production environment',
          config: {
            rateLimit: { default: 10000 },
            auth: { required: true },
            logging: { level: 'warn' }
          }
        }
      ];

      for (const env of environments) {
        const existing = await client.query(
          'SELECT id FROM environments WHERE tenant_id = $1 AND slug = $2',
          [tenantId, env.slug]
        );

        if (existing.rows.length === 0) {
          await client.query(`
            INSERT INTO environments (tenant_id, name, slug, description, config, is_active)
            VALUES ($1, $2, $3, $4, $5, $6)
          `, [
            tenantId,
            env.name,
            env.slug,
            env.description,
            JSON.stringify(env.config),
            env.slug === 'production'
          ]);
          console.log(`✓ Created ${env.name} environment`);
        } else {
          console.log(`✓ ${env.name} environment already exists`);
        }
      }
    } finally {
      client.release();
    }
  }

  async createSampleAPIKey(tenantId, userId) {
    const client = await this.pool.connect();
    try {
      // Check if sample API key exists
      const existing = await client.query(
        'SELECT id FROM api_keys WHERE tenant_id = $1 AND name = $2',
        [tenantId, 'Sample API Key']
      );

      if (existing.rows.length > 0) {
        console.log('✓ Sample API key already exists');
        return;
      }

      // Generate API key
      const crypto = require('crypto');
      const apiKey = 'gw_' + crypto.randomBytes(32).toString('hex');
      const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

      await client.query(`
        INSERT INTO api_keys (
          key_hash, name, user_id, tenant_id, permissions, 
          rate_limit, quota_monthly, is_active
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        keyHash,
        'Sample API Key',
        userId,
        tenantId,
        JSON.stringify(['read', 'write']),
        1000,
        100000,
        true
      ]);

      console.log('✓ Created sample API key');
      console.log(`   Key: ${apiKey}`);
      console.log('   ⚠️  Store this key securely - it won\'t be shown again!');
    } finally {
      client.release();
    }
  }

  async createDefaultPolicies(tenantId) {
    const client = await this.pool.connect();
    try {
      const policies = [
        {
          name: 'Rate Limiting',
          description: 'Basic rate limiting policy',
          code: `
            export default async function rateLimitPolicy(request, context, options) {
              const key = request.headers['x-api-key'];
              const limit = options.limit || 1000;
              
              // Implementation would check rate limits
              return request;
            }
          `,
          version: '1.0.0',
          category: 'security'
        },
        {
          name: 'Request Validation',
          description: 'Validate incoming requests',
          code: `
            export default async function validateRequest(request, context, options) {
              if (!request.body && options.requireBody) {
                return new Response('Request body required', { status: 400 });
              }
              return request;
            }
          `,
          version: '1.0.0',
          category: 'validation'
        }
      ];

      for (const policy of policies) {
        const existing = await client.query(
          'SELECT id FROM policies WHERE tenant_id = $1 AND name = $2',
          [tenantId, policy.name]
        );

        if (existing.rows.length === 0) {
          await client.query(`
            INSERT INTO policies (
              tenant_id, name, description, code, version, 
              category, is_active, is_system
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          `, [
            tenantId,
            policy.name,
            policy.description,
            policy.code,
            policy.version,
            policy.category,
            true,
            true
          ]);
          console.log(`✓ Created ${policy.name} policy`);
        } else {
          console.log(`✓ ${policy.name} policy already exists`);
        }
      }
    } finally {
      client.release();
    }
  }

  async createHealthCheckRoute(tenantId) {
    const client = await this.pool.connect();
    try {
      const existing = await client.query(
        'SELECT id FROM routes WHERE tenant_id = $1 AND path = $2',
        [tenantId, '/health']
      );

      if (existing.rows.length === 0) {
        await client.query(`
          INSERT INTO routes (
            tenant_id, path, method, target_url, auth_required,
            rate_limit, timeout, policies, is_active
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [
          tenantId,
          '/health',
          'GET',
          'http://localhost:3000/health',
          false,
          null,
          5000,
          JSON.stringify([]),
          true
        ]);
        console.log('✓ Created health check route');
      } else {
        console.log('✓ Health check route already exists');
      }
    } finally {
      client.release();
    }
  }

  async run() {
    try {
      console.log('🌱 Starting production database seeding...');
      
      // Create default tenant
      const tenantId = await this.createDefaultTenant();
      
      // Create admin user
      const userId = await this.createAdminUser(tenantId);
      
      // Create default environments
      await this.createDefaultEnvironments(tenantId);
      
      // Create sample API key
      await this.createSampleAPIKey(tenantId, userId);
      
      // Create default policies
      await this.createDefaultPolicies(tenantId);
      
      // Create health check route
      await this.createHealthCheckRoute(tenantId);
      
      console.log('\n🎉 Production seeding completed successfully!');
      console.log('\nNext steps:');
      console.log('1. Change the admin password immediately');
      console.log('2. Configure your first API routes');
      console.log('3. Set up monitoring and alerting');
      console.log('4. Review security settings');
      
    } catch (error) {
      console.error('💥 Seeding failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }

  async clean() {
    try {
      console.log('🧹 Cleaning production database...');
      console.log('⚠️  This will remove ALL data!');
      
      // Confirm in production
      if (process.env.NODE_ENV === 'production' && !process.env.FORCE_CLEAN) {
        console.log('❌ Cleaning disabled in production. Set FORCE_CLEAN=true to override.');
        return;
      }
      
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        
        // Drop all data in reverse dependency order
        const tables = [
          'request_logs', 'webhook_deliveries', 'webhooks', 'api_key_usage',
          'api_keys', 'routes', 'policies', 'environments', 'users', 'tenants'
        ];
        
        for (const table of tables) {
          await client.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
          console.log(`✓ Cleaned ${table}`);
        }
        
        await client.query('COMMIT');
        console.log('🎉 Database cleaned successfully!');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    } catch (error) {
      console.error('💥 Cleaning failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  const seeder = new ProductionSeeder();
  
  switch (command) {
    case 'seed':
      await seeder.run();
      break;
    case 'clean':
      await seeder.clean();
      break;
    default:
      console.log('Usage: node seed-production.js [seed|clean]');
      console.log('  seed  - Seed the database with initial data');
      console.log('  clean - Clean all data from the database');
      process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = ProductionSeeder;
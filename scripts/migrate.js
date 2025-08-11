#!/usr/bin/env node

// Database migration runner script
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

class MigrationRunner {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async init() {
    // Create migrations table if it doesn't exist
    const createMigrationsTable = `
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    
    await this.pool.query(createMigrationsTable);
    console.log('✓ Migrations table ready');
  }

  async getExecutedMigrations() {
    const result = await this.pool.query('SELECT filename FROM migrations ORDER BY id');
    return result.rows.map(row => row.filename);
  }

  async getMigrationFiles() {
    const migrationsDir = path.join(__dirname, '../sql/migrations');
    
    if (!fs.existsSync(migrationsDir)) {
      fs.mkdirSync(migrationsDir, { recursive: true });
      console.log('✓ Created migrations directory');
      return [];
    }

    const files = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();
    
    return files;
  }

  async executeMigration(filename) {
    const filePath = path.join(__dirname, '../sql/migrations', filename);
    const sql = fs.readFileSync(filePath, 'utf8');
    
    console.log(`Executing migration: ${filename}`);
    
    try {
      // Execute migration in a transaction
      await this.pool.query('BEGIN');
      
      // Split SQL by semicolons and execute each statement
      const statements = sql.split(';').filter(stmt => stmt.trim().length > 0);
      
      for (const statement of statements) {
        if (statement.trim()) {
          await this.pool.query(statement);
        }
      }
      
      // Record migration as executed
      await this.pool.query(
        'INSERT INTO migrations (filename) VALUES ($1)',
        [filename]
      );
      
      await this.pool.query('COMMIT');
      console.log(`✓ Migration ${filename} executed successfully`);
      
    } catch (error) {
      await this.pool.query('ROLLBACK');
      console.error(`✗ Migration ${filename} failed:`, error.message);
      throw error;
    }
  }

  async run() {
    try {
      console.log('Starting database migrations...\n');
      
      await this.init();
      
      const executedMigrations = await this.getExecutedMigrations();
      const migrationFiles = await this.getMigrationFiles();
      
      const pendingMigrations = migrationFiles.filter(
        file => !executedMigrations.includes(file)
      );
      
      if (pendingMigrations.length === 0) {
        console.log('✓ No pending migrations');
        return;
      }
      
      console.log(`Found ${pendingMigrations.length} pending migration(s):`);
      pendingMigrations.forEach(file => console.log(`  - ${file}`));
      console.log('');
      
      for (const migration of pendingMigrations) {
        await this.executeMigration(migration);
      }
      
      console.log(`\n✓ All migrations completed successfully`);
      
    } catch (error) {
      console.error('\n✗ Migration failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }

  async rollback(steps = 1) {
    try {
      console.log(`Rolling back ${steps} migration(s)...\n`);
      
      const executedMigrations = await this.pool.query(
        'SELECT filename FROM migrations ORDER BY id DESC LIMIT $1',
        [steps]
      );
      
      if (executedMigrations.rows.length === 0) {
        console.log('✓ No migrations to rollback');
        return;
      }
      
      for (const row of executedMigrations.rows) {
        const filename = row.filename;
        console.log(`Rolling back migration: ${filename}`);
        
        // Remove from migrations table
        await this.pool.query('DELETE FROM migrations WHERE filename = $1', [filename]);
        console.log(`✓ Rollback recorded for ${filename}`);
      }
      
      console.log('\n⚠️  Note: Rollback only removes migration records.');
      console.log('   You may need to manually revert schema changes.');
      
    } catch (error) {
      console.error('\n✗ Rollback failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }

  async status() {
    try {
      await this.init();
      
      const executedMigrations = await this.getExecutedMigrations();
      const migrationFiles = await this.getMigrationFiles();
      
      console.log('Migration Status:\n');
      
      if (migrationFiles.length === 0) {
        console.log('No migration files found');
        return;
      }
      
      migrationFiles.forEach(file => {
        const status = executedMigrations.includes(file) ? '✓ Executed' : '⏳ Pending';
        console.log(`  ${status} - ${file}`);
      });
      
      const pendingCount = migrationFiles.length - executedMigrations.length;
      console.log(`\nTotal: ${migrationFiles.length} migrations, ${pendingCount} pending`);
      
    } catch (error) {
      console.error('Status check failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  const runner = new MigrationRunner();
  
  switch (command) {
    case 'up':
    case 'migrate':
      await runner.run();
      break;
      
    case 'rollback':
      const steps = parseInt(process.argv[3]) || 1;
      await runner.rollback(steps);
      break;
      
    case 'status':
      await runner.status();
      break;
      
    default:
      console.log('Usage:');
      console.log('  node scripts/migrate.js up        - Run pending migrations');
      console.log('  node scripts/migrate.js rollback [n] - Rollback n migrations (default: 1)');
      console.log('  node scripts/migrate.js status    - Show migration status');
      process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = MigrationRunner;
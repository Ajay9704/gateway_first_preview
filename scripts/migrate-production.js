#!/usr/bin/env node

const { Pool } = require('pg');
const fs = require('fs').promises;
const path = require('path');

class ProductionMigrator {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }

  async ensureMigrationsTable() {
    const query = `
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT NOW(),
        checksum VARCHAR(64) NOT NULL
      );
    `;
    await this.pool.query(query);
    console.log('✓ Migrations table ensured');
  }

  async getExecutedMigrations() {
    const result = await this.pool.query('SELECT filename, checksum FROM migrations ORDER BY id');
    return result.rows;
  }

  async calculateChecksum(content) {
    const crypto = require('crypto');
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  async getMigrationFiles() {
    const migrationsDir = path.join(__dirname, '../sql/migrations');
    const files = await fs.readdir(migrationsDir);
    return files
      .filter(file => file.endsWith('.sql'))
      .sort()
      .map(file => path.join(migrationsDir, file));
  }

  async executeMigration(filePath) {
    const filename = path.basename(filePath);
    const content = await fs.readFile(filePath, 'utf8');
    const checksum = await this.calculateChecksum(content);

    console.log(`Executing migration: ${filename}`);
    
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      
      // Execute the migration
      await client.query(content);
      
      // Record the migration
      await client.query(
        'INSERT INTO migrations (filename, checksum) VALUES ($1, $2)',
        [filename, checksum]
      );
      
      await client.query('COMMIT');
      console.log(`✓ Migration ${filename} completed successfully`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`✗ Migration ${filename} failed:`, error.message);
      throw error;
    } finally {
      client.release();
    }
  }

  async validateMigration(filePath, executedMigration) {
    const content = await fs.readFile(filePath, 'utf8');
    const currentChecksum = await this.calculateChecksum(content);
    
    if (currentChecksum !== executedMigration.checksum) {
      throw new Error(
        `Migration ${executedMigration.filename} has been modified after execution. ` +
        `Expected checksum: ${executedMigration.checksum}, got: ${currentChecksum}`
      );
    }
  }

  async run() {
    try {
      console.log('🚀 Starting production database migration...');
      
      await this.ensureMigrationsTable();
      
      const executedMigrations = await this.getExecutedMigrations();
      const migrationFiles = await this.getMigrationFiles();
      
      console.log(`Found ${migrationFiles.length} migration files`);
      console.log(`${executedMigrations.length} migrations already executed`);
      
      const executedMap = new Map(
        executedMigrations.map(m => [m.filename, m])
      );
      
      let newMigrations = 0;
      
      for (const filePath of migrationFiles) {
        const filename = path.basename(filePath);
        const executed = executedMap.get(filename);
        
        if (executed) {
          // Validate existing migration hasn't changed
          await this.validateMigration(filePath, executed);
          console.log(`✓ Migration ${filename} already executed and validated`);
        } else {
          // Execute new migration
          await this.executeMigration(filePath);
          newMigrations++;
        }
      }
      
      console.log(`\n🎉 Migration completed successfully!`);
      console.log(`- Total migrations: ${migrationFiles.length}`);
      console.log(`- New migrations executed: ${newMigrations}`);
      console.log(`- Previously executed: ${executedMigrations.length}`);
      
    } catch (error) {
      console.error('💥 Migration failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }

  async rollback(steps = 1) {
    try {
      console.log(`🔄 Rolling back ${steps} migration(s)...`);
      
      const result = await this.pool.query(
        'SELECT filename FROM migrations ORDER BY id DESC LIMIT $1',
        [steps]
      );
      
      if (result.rows.length === 0) {
        console.log('No migrations to rollback');
        return;
      }
      
      for (const row of result.rows) {
        console.log(`Rolling back migration: ${row.filename}`);
        
        // Check if rollback file exists
        const rollbackFile = path.join(
          __dirname, 
          '../sql/rollbacks', 
          row.filename.replace('.sql', '.rollback.sql')
        );
        
        try {
          const rollbackContent = await fs.readFile(rollbackFile, 'utf8');
          
          const client = await this.pool.connect();
          try {
            await client.query('BEGIN');
            await client.query(rollbackContent);
            await client.query('DELETE FROM migrations WHERE filename = $1', [row.filename]);
            await client.query('COMMIT');
            console.log(`✓ Rolled back ${row.filename}`);
          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          } finally {
            client.release();
          }
        } catch (error) {
          if (error.code === 'ENOENT') {
            console.warn(`⚠️  No rollback file found for ${row.filename}`);
          } else {
            throw error;
          }
        }
      }
      
      console.log('🎉 Rollback completed successfully!');
    } catch (error) {
      console.error('💥 Rollback failed:', error.message);
      process.exit(1);
    } finally {
      await this.pool.end();
    }
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  const migrator = new ProductionMigrator();
  
  switch (command) {
    case 'up':
      await migrator.run();
      break;
    case 'rollback':
      const steps = parseInt(process.argv[3]) || 1;
      await migrator.rollback(steps);
      break;
    case 'status':
      await migrator.ensureMigrationsTable();
      const executed = await migrator.getExecutedMigrations();
      console.log(`Executed migrations: ${executed.length}`);
      executed.forEach(m => console.log(`- ${m.filename} (${m.executed_at})`));
      await migrator.pool.end();
      break;
    default:
      console.log('Usage: node migrate-production.js [up|rollback|status] [steps]');
      console.log('  up       - Run all pending migrations');
      console.log('  rollback - Rollback migrations (default: 1 step)');
      console.log('  status   - Show migration status');
      process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = ProductionMigrator;
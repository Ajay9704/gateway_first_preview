const fastify = require('fastify')({ logger: true });
const path = require('path');
require('dotenv').config();

async function start() {
  try {
    // Register CORS
    await fastify.register(require('@fastify/cors'), {
      origin: true
    });

    // Database connection
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL
    });

    fastify.decorate('db', { pool });

    // Redis connection
    await fastify.register(require('@fastify/redis'), {
      url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    // Routes
    await fastify.register(require('./routes'));

    const port = process.env.ADMIN_PORT || 3001;
    await fastify.listen({ port, host: '0.0.0.0' });
    
    console.log(`🔧 Admin Dashboard running on port ${port}`);
    
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
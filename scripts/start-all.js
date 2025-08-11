#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('🚀 Starting Professional API Gateway Platform...\n');

// Check if all required directories exist
const requiredDirs = [
  'admin-dashboard',
  'developer-portal',
  'src'
];

for (const dir of requiredDirs) {
  if (!fs.existsSync(dir)) {
    console.error(`❌ Required directory '${dir}' not found!`);
    process.exit(1);
  }
}

// Function to spawn a process with proper logging
function spawnProcess(command, args, options = {}) {
  const proc = spawn(command, args, {
    stdio: 'pipe',
    shell: true,
    ...options
  });

  proc.stdout.on('data', (data) => {
    console.log(`[${options.name || 'Process'}] ${data.toString().trim()}`);
  });

  proc.stderr.on('data', (data) => {
    console.error(`[${options.name || 'Process'}] ${data.toString().trim()}`);
  });

  proc.on('close', (code) => {
    if (code !== 0) {
      console.error(`[${options.name || 'Process'}] Process exited with code ${code}`);
    }
  });

  return proc;
}

// Start all services
async function startAll() {
  console.log('📦 Installing dependencies...\n');
  
  // Install main dependencies
  console.log('Installing main project dependencies...');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['install'], { stdio: 'inherit', shell: true });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install failed with code ${code}`));
    });
  });

  // Install admin dashboard dependencies
  console.log('Installing admin dashboard dependencies...');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['install'], { 
      stdio: 'inherit', 
      shell: true,
      cwd: path.join(process.cwd(), 'admin-dashboard')
    });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Admin dashboard npm install failed with code ${code}`));
    });
  });

  // Install developer portal dependencies
  console.log('Installing developer portal dependencies...');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['install'], { 
      stdio: 'inherit', 
      shell: true,
      cwd: path.join(process.cwd(), 'developer-portal')
    });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Developer portal npm install failed with code ${code}`));
    });
  });

  console.log('\n🔧 Setting up database...\n');
  
  // Run database migrations
  console.log('Running database migrations...');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['run', 'migrate'], { stdio: 'inherit', shell: true });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else {
        console.log('Migration failed, but continuing...');
        resolve(); // Continue even if migration fails
      }
    });
  });

  // Seed database
  console.log('Seeding database with sample data...');
  await new Promise((resolve, reject) => {
    const proc = spawn('npm', ['run', 'db:seed'], { stdio: 'inherit', shell: true });
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else {
        console.log('Seeding failed, but continuing...');
        resolve(); // Continue even if seeding fails
      }
    });
  });

  console.log('\n🌟 Starting all services...\n');

  // Start API Gateway (Backend)
  console.log('🔧 Starting API Gateway Backend on http://localhost:3000');
  const gateway = spawnProcess('npm', ['run', 'dev'], {
    name: 'API-Gateway',
    cwd: process.cwd()
  });

  // Wait a bit for the gateway to start
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Start Admin Dashboard
  console.log('📊 Starting Admin Dashboard on http://localhost:5173');
  const adminDashboard = spawnProcess('npm', ['run', 'dev'], {
    name: 'Admin-Dashboard',
    cwd: path.join(process.cwd(), 'admin-dashboard')
  });

  // Wait a bit for the admin dashboard to start
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Start Developer Portal
  console.log('🌐 Starting Developer Portal on http://localhost:3001');
  const developerPortal = spawnProcess('npm', ['run', 'dev'], {
    name: 'Developer-Portal',
    cwd: path.join(process.cwd(), 'developer-portal')
  });

  // Display access information
  setTimeout(() => {
    console.log('\n' + '='.repeat(80));
    console.log('🎉 PROFESSIONAL API GATEWAY PLATFORM IS READY!');
    console.log('='.repeat(80));
    console.log('');
    console.log('📊 Admin Dashboard:     http://localhost:5173');
    console.log('   - Login with: admin@example.com / admin123');
    console.log('   - Features: API Keys, Analytics, Tenants, Policies, Webhooks, Billing');
    console.log('');
    console.log('🌐 Developer Portal:    http://localhost:3001');
    console.log('   - Public API documentation and testing');
    console.log('   - Developer self-service features');
    console.log('');
    console.log('🔧 API Gateway:         http://localhost:3000');
    console.log('   - Main API endpoint');
    console.log('   - Swagger UI: http://localhost:3000/documentation');
    console.log('');
    console.log('📈 Monitoring:');
    console.log('   - Metrics: http://localhost:3000/metrics');
    console.log('   - Health: http://localhost:3000/health');
    console.log('');
    console.log('🔑 Sample API Key: gw_test_key_12345');
    console.log('');
    console.log('Press Ctrl+C to stop all services');
    console.log('='.repeat(80));
  }, 5000);

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down all services...');
    gateway.kill();
    adminDashboard.kill();
    developerPortal.kill();
    process.exit(0);
  });

  // Keep the process alive
  process.stdin.resume();
}

// Start everything
startAll().catch(error => {
  console.error('❌ Failed to start services:', error.message);
  process.exit(1);
});
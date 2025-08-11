#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('🚀 Starting Zuplo API Management Platform...\n');

// Check if dependencies are installed
const checkDependencies = () => {
  const mainNodeModules = path.join(__dirname, 'node_modules');
  const adminNodeModules = path.join(__dirname, 'admin-dashboard', 'node_modules');
  
  if (!fs.existsSync(mainNodeModules)) {
    console.log('❌ Main dependencies not found. Please run: npm install');
    process.exit(1);
  }
  
  if (!fs.existsSync(adminNodeModules)) {
    console.log('❌ Admin dashboard dependencies not found. Please run: cd admin-dashboard && npm install');
    process.exit(1);
  }
  
  console.log('✅ Dependencies check passed');
};

// Check environment file
const checkEnvironment = () => {
  const envFile = path.join(__dirname, '.env');
  if (!fs.existsSync(envFile)) {
    console.log('⚠️  .env file not found. Creating from template...');
    const envExample = path.join(__dirname, '.env.example');
    if (fs.existsSync(envExample)) {
      fs.copyFileSync(envExample, envFile);
      console.log('✅ .env file created from template');
    } else {
      console.log('❌ .env.example not found. Please create .env manually');
    }
  } else {
    console.log('✅ Environment file found');
  }
};

// Start services
const startServices = () => {
  console.log('\n🔧 Starting services...\n');
  
  // Start API Gateway
  console.log('📡 Starting API Gateway on port 3000...');
  const gateway = spawn('npm', ['run', 'dev'], {
    stdio: 'pipe',
    shell: true
  });
  
  gateway.stdout.on('data', (data) => {
    console.log(`[Gateway] ${data.toString().trim()}`);
  });
  
  gateway.stderr.on('data', (data) => {
    console.log(`[Gateway Error] ${data.toString().trim()}`);
  });
  
  // Start Admin Dashboard
  console.log('🎛️  Starting Admin Dashboard on port 5173...');
  const dashboard = spawn('npm', ['run', 'dev'], {
    cwd: path.join(__dirname, 'admin-dashboard'),
    stdio: 'pipe',
    shell: true
  });
  
  dashboard.stdout.on('data', (data) => {
    console.log(`[Dashboard] ${data.toString().trim()}`);
  });
  
  dashboard.stderr.on('data', (data) => {
    console.log(`[Dashboard Error] ${data.toString().trim()}`);
  });
  
  // Handle process termination
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down services...');
    gateway.kill();
    dashboard.kill();
    process.exit(0);
  });
  
  // Show access URLs after a delay
  setTimeout(() => {
    console.log('\n🌐 Services are starting up...');
    console.log('┌─────────────────────────────────────────────────┐');
    console.log('│                 Zuplo Platform                 │');
    console.log('├─────────────────────────────────────────────────┤');
    console.log('│ 🏠 Landing Page:    http://localhost:5173      │');
    console.log('│ 📡 API Gateway:     http://localhost:3000      │');
    console.log('│ 📚 Developer Docs:  http://localhost:3000/docs │');
    console.log('│ 🔍 Health Check:    http://localhost:3000/health│');
    console.log('└─────────────────────────────────────────────────┘');
    console.log('\n💡 Press Ctrl+C to stop all services');
  }, 3000);
};

// Main execution
const main = () => {
  try {
    checkDependencies();
    checkEnvironment();
    startServices();
  } catch (error) {
    console.error('❌ Error starting Zuplo platform:', error.message);
    process.exit(1);
  }
};

main();
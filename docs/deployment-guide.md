# API Gateway Deployment Guide

This guide covers the deployment and infrastructure setup for the Professional API Gateway Interface.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Docker Deployment](#docker-deployment)
4. [Kubernetes Deployment](#kubernetes-deployment)
5. [Database Setup](#database-setup)
6. [Monitoring Setup](#monitoring-setup)
7. [Backup and Recovery](#backup-and-recovery)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- **Operating System**: Linux (Ubuntu 20.04+ recommended) or macOS
- **CPU**: Minimum 4 cores, 8 cores recommended for production
- **Memory**: Minimum 8GB RAM, 16GB+ recommended for production
- **Storage**: Minimum 50GB SSD, 200GB+ recommended for production
- **Network**: Stable internet connection for external dependencies

### Required Software

```bash
# Docker and Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh
sudo usermod -aG docker $USER

# Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Kubernetes (for production)
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl

# Node.js (for development)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# PostgreSQL client tools
sudo apt-get install -y postgresql-client

# Redis client tools
sudo apt-get install -y redis-tools
```

## Environment Setup

### Environment Variables

Create environment-specific configuration files:

#### Production Environment (.env.production)

```bash
# Database Configuration
DATABASE_URL=postgresql://gateway:${POSTGRES_PASSWORD}@postgres:5432/gateway_prod
POSTGRES_PASSWORD=your_secure_password_here

# Redis Configuration
REDIS_URL=redis://redis:6379
REDIS_PASSWORD=your_redis_password_here

# JWT Configuration
JWT_SECRET=your_jwt_secret_here_minimum_32_characters

# Stripe Configuration (for monetization)
STRIPE_SECRET_KEY=sk_live_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_live_your_stripe_publishable_key

# Monitoring
PROMETHEUS_URL=http://prometheus:9090
GRAFANA_ADMIN_PASSWORD=your_grafana_password

# Backup Configuration
AWS_S3_BACKUP_BUCKET=your-backup-bucket
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key

# Notification Configuration
WEBHOOK_URL=https://your-webhook-url.com/notify
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/your/slack/webhook

# Security
ADMIN_PASSWORD=your_admin_password_here
```

#### Staging Environment (.env.staging)

```bash
# Similar to production but with staging values
DATABASE_URL=postgresql://gateway:${POSTGRES_PASSWORD}@postgres:5432/gateway_staging
STRIPE_SECRET_KEY=sk_test_your_stripe_test_key
# ... other staging-specific values
```

### SSL Certificates

For production deployment, obtain SSL certificates:

```bash
# Using Let's Encrypt with Certbot
sudo apt-get install certbot
sudo certbot certonly --standalone -d api.yourdomain.com
sudo certbot certonly --standalone -d admin.yourdomain.com
sudo certbot certonly --standalone -d portal.yourdomain.com

# Copy certificates to ssl directory
sudo mkdir -p ssl
sudo cp /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem ssl/
sudo cp /etc/letsencrypt/live/api.yourdomain.com/privkey.pem ssl/
```

## Docker Deployment

### Development Deployment

```bash
# Clone the repository
git clone <repository-url>
cd api-gateway

# Start development environment
docker-compose up -d

# Check service status
docker-compose ps

# View logs
docker-compose logs -f gateway
```

### Production Deployment

```bash
# Set environment variables
source .env.production

# Deploy using production compose file
docker-compose -f docker-compose.production.yml up -d

# Run database migrations
docker-compose -f docker-compose.production.yml exec gateway npm run migrate

# Seed initial data
docker-compose -f docker-compose.production.yml exec gateway npm run seed

# Verify deployment
curl http://localhost:3000/health
```

### Automated Deployment

Use the deployment script for automated deployments:

```bash
# Make deployment script executable
chmod +x scripts/deploy.sh

# Deploy to production
./scripts/deploy.sh production v1.0.0

# Deploy to staging
./scripts/deploy.sh staging latest

# Rollback deployment
./scripts/deploy.sh rollback
```

## Kubernetes Deployment

### Cluster Setup

```bash
# Create namespace
kubectl apply -f k8s/namespace.yaml

# Apply configurations
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secrets.yaml
```

### Database Deployment

```bash
# Deploy PostgreSQL
kubectl apply -f k8s/postgres.yaml

# Wait for database to be ready
kubectl wait --for=condition=ready pod -l app=postgres -n api-gateway --timeout=300s

# Deploy Redis
kubectl apply -f k8s/redis.yaml
```

### Application Deployment

```bash
# Deploy gateway services
kubectl apply -f k8s/gateway.yaml
kubectl apply -f k8s/admin-dashboard.yaml
kubectl apply -f k8s/developer-portal.yaml

# Deploy ingress
kubectl apply -f k8s/ingress.yaml

# Check deployment status
kubectl get pods -n api-gateway
kubectl get services -n api-gateway
```

### Scaling

```bash
# Scale gateway instances
kubectl scale deployment gateway --replicas=5 -n api-gateway

# Enable auto-scaling
kubectl apply -f k8s/gateway.yaml  # Contains HPA configuration

# Monitor scaling
kubectl get hpa -n api-gateway
```

## Database Setup

### Initial Setup

```bash
# Run migrations
node scripts/migrate-production.js up

# Seed initial data
node scripts/seed-production.js seed

# Check migration status
node scripts/migrate-production.js status
```

### Migration Management

```bash
# Create new migration
cat > sql/migrations/012_new_feature.sql << EOF
-- Add new feature
CREATE TABLE new_feature (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
EOF

# Run new migration
node scripts/migrate-production.js up

# Rollback migration (if needed)
node scripts/migrate-production.js rollback 1
```

## Monitoring Setup

### Prometheus and Grafana

```bash
# Start monitoring stack
docker-compose -f docker-compose.production.yml up -d prometheus grafana

# Access Grafana
open http://localhost:3003
# Login: admin / your_grafana_password

# Import dashboards
# Navigate to + > Import > Upload JSON file
# Use monitoring/grafana/dashboards/api-gateway-overview.json
```

### Custom Metrics

Add custom metrics to your application:

```javascript
// In your application code
const prometheus = require('prom-client');

// Create custom metrics
const customCounter = new prometheus.Counter({
  name: 'custom_operations_total',
  help: 'Total number of custom operations',
  labelNames: ['operation_type', 'status']
});

// Use in your code
customCounter.inc({ operation_type: 'api_call', status: 'success' });
```

### Alerting

Configure alerting rules in `monitoring/alert_rules.yml`:

```yaml
- alert: CustomAlert
  expr: custom_operations_total{status="error"} > 10
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: "High error rate in custom operations"
```

## Backup and Recovery

### Automated Backups

```bash
# Set up daily backups
echo "0 2 * * * /path/to/scripts/backup-database.sh full" | crontab -

# Set up weekly full backups with S3 upload
echo "0 1 * * 0 AWS_S3_BACKUP_BUCKET=your-bucket /path/to/scripts/backup-database.sh full" | crontab -
```

### Manual Backup

```bash
# Create full backup
./scripts/backup-database.sh full

# Create incremental backup
./scripts/backup-database.sh incremental

# List backups
ls -la /backups/
```

### Disaster Recovery

```bash
# Test disaster recovery procedures
./scripts/disaster-recovery.sh test

# Create disaster recovery backup
./scripts/disaster-recovery.sh backup

# Restore from backup
./scripts/disaster-recovery.sh restore disaster_recovery_20240101_120000.tar.gz
```

### Recovery Testing

```bash
# Test backup integrity
./scripts/disaster-recovery.sh test

# Restore to staging environment for testing
ENVIRONMENT=staging ./scripts/disaster-recovery.sh restore backup_file.tar.gz
```

## Security Considerations

### Network Security

```bash
# Configure firewall
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw --force enable

# Restrict database access
# Only allow connections from application servers
```

### SSL/TLS Configuration

```nginx
# In nginx.conf
server {
    listen 443 ssl http2;
    ssl_certificate /etc/nginx/ssl/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/privkey.pem;
    
    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
}
```

### Secrets Management

```bash
# Use environment variables for secrets
# Never commit secrets to version control
# Use tools like HashiCorp Vault for production

# Rotate secrets regularly
./scripts/rotate-secrets.sh
```

## Performance Optimization

### Database Optimization

```sql
-- Add indexes for frequently queried columns
CREATE INDEX CONCURRENTLY idx_api_keys_tenant_id ON api_keys(tenant_id);
CREATE INDEX CONCURRENTLY idx_request_logs_timestamp ON request_logs(timestamp);

-- Analyze query performance
EXPLAIN ANALYZE SELECT * FROM request_logs WHERE timestamp > NOW() - INTERVAL '1 hour';
```

### Caching Strategy

```javascript
// Redis caching configuration
const redis = require('redis');
const client = redis.createClient({
  url: process.env.REDIS_URL,
  retry_strategy: (options) => {
    return Math.min(options.attempt * 100, 3000);
  }
});

// Cache frequently accessed data
await client.setex('api_key:' + keyId, 3600, JSON.stringify(keyData));
```

### Load Balancing

```yaml
# Kubernetes load balancing
apiVersion: v1
kind: Service
metadata:
  name: gateway-service
spec:
  selector:
    app: gateway
  ports:
  - port: 3000
    targetPort: 3000
  type: LoadBalancer
  sessionAffinity: ClientIP
```

## Troubleshooting

### Common Issues

#### Database Connection Issues

```bash
# Check database connectivity
pg_isready -h localhost -p 5432 -U gateway

# Check database logs
docker-compose logs postgres

# Reset database connection pool
docker-compose restart gateway
```

#### Redis Connection Issues

```bash
# Check Redis connectivity
redis-cli -h localhost -p 6379 ping

# Check Redis memory usage
redis-cli info memory

# Clear Redis cache
redis-cli flushall
```

#### High Memory Usage

```bash
# Check memory usage
docker stats

# Check for memory leaks
node --inspect scripts/memory-check.js

# Restart services if needed
docker-compose restart gateway
```

### Log Analysis

```bash
# View application logs
docker-compose logs -f gateway

# Search for errors
docker-compose logs gateway | grep ERROR

# Monitor real-time logs
tail -f /var/log/gateway/application.log
```

### Performance Issues

```bash
# Check system resources
htop
iotop
nethogs

# Analyze slow queries
docker-compose exec postgres psql -U gateway -c "SELECT query, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"

# Monitor API response times
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/health
```

### Health Checks

```bash
# Gateway health check
curl http://localhost:3000/health

# Database health check
curl http://localhost:3000/health/database

# Redis health check
curl http://localhost:3000/health/redis

# Full system health check
./scripts/health-check.sh
```

## Maintenance

### Regular Maintenance Tasks

```bash
# Weekly maintenance script
#!/bin/bash

# Update system packages
sudo apt update && sudo apt upgrade -y

# Clean up Docker images
docker system prune -f

# Rotate logs
logrotate /etc/logrotate.d/gateway

# Update SSL certificates
certbot renew --quiet

# Run database maintenance
docker-compose exec postgres psql -U gateway -c "VACUUM ANALYZE;"

# Check backup integrity
./scripts/disaster-recovery.sh test
```

### Monitoring and Alerting

```bash
# Set up monitoring alerts
# Configure Prometheus alerts for:
# - High error rates
# - High response times
# - Database connection issues
# - Memory/CPU usage
# - Disk space

# Set up log monitoring
# Configure log aggregation with ELK stack or similar
# Set up alerts for error patterns
```

### Updates and Upgrades

```bash
# Update application
git pull origin main
./scripts/deploy.sh production v1.1.0

# Update dependencies
npm audit fix
docker-compose build --no-cache

# Database schema updates
node scripts/migrate-production.js up
```

This deployment guide provides comprehensive instructions for setting up and maintaining the API Gateway infrastructure. Follow the steps appropriate for your environment and requirements.
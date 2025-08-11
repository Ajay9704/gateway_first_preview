#!/bin/bash

# Disaster Recovery Script for API Gateway
# Usage: ./disaster-recovery.sh [backup|restore|test] [backup-file]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKUP_DIR="/backups"
RECOVERY_LOG="/var/log/disaster-recovery.log"

# Configuration
DATABASE_URL=${DATABASE_URL:-"postgresql://gateway:password@localhost:5432/gateway_prod"}
REDIS_URL=${REDIS_URL:-"redis://localhost:6379"}
S3_BACKUP_BUCKET=${AWS_S3_BACKUP_BUCKET:-""}

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$RECOVERY_LOG"
}

# Parse database URL
parse_db_url() {
    DB_HOST=$(echo $DATABASE_URL | sed -n 's/.*@\([^:]*\):.*/\1/p')
    DB_PORT=$(echo $DATABASE_URL | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
    DB_NAME=$(echo $DATABASE_URL | sed -n 's/.*\/\([^?]*\).*/\1/p')
    DB_USER=$(echo $DATABASE_URL | sed -n 's/.*\/\/\([^:]*\):.*/\1/p')
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check required tools
    for tool in pg_dump pg_restore redis-cli aws; do
        if ! command -v $tool &> /dev/null; then
            log "ERROR: $tool is not installed"
            exit 1
        fi
    done
    
    # Check database connectivity
    if ! PGPASSWORD=$POSTGRES_PASSWORD pg_isready -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME; then
        log "ERROR: Cannot connect to database"
        exit 1
    fi
    
    # Check Redis connectivity
    if ! redis-cli -u $REDIS_URL ping > /dev/null; then
        log "ERROR: Cannot connect to Redis"
        exit 1
    fi
    
    log "Prerequisites check passed"
}

# Create full system backup
create_backup() {
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_name="disaster_recovery_$timestamp"
    local backup_path="$BACKUP_DIR/$backup_name"
    
    log "Starting disaster recovery backup: $backup_name"
    
    # Create backup directory
    mkdir -p "$backup_path"
    
    # 1. Database backup
    log "Backing up PostgreSQL database..."
    PGPASSWORD=$POSTGRES_PASSWORD pg_dump \
        -h $DB_HOST \
        -p $DB_PORT \
        -U $DB_USER \
        -d $DB_NAME \
        --verbose \
        --clean \
        --if-exists \
        --create \
        --format=custom \
        --compress=9 \
        --file="$backup_path/database.backup"
    
    # 2. Redis backup
    log "Backing up Redis data..."
    redis-cli -u $REDIS_URL --rdb "$backup_path/redis.rdb"
    
    # 3. Configuration backup
    log "Backing up configuration files..."
    tar -czf "$backup_path/config.tar.gz" \
        config/ \
        k8s/ \
        monitoring/ \
        scripts/ \
        sql/ \
        .env.example \
        docker-compose.production.yml
    
    # 4. Application logs (last 7 days)
    log "Backing up recent logs..."
    if [ -d "/app/logs" ]; then
        find /app/logs -name "*.log" -mtime -7 -exec tar -czf "$backup_path/logs.tar.gz" {} +
    fi
    
    # 5. SSL certificates
    log "Backing up SSL certificates..."
    if [ -d "/etc/nginx/ssl" ]; then
        tar -czf "$backup_path/ssl.tar.gz" /etc/nginx/ssl/
    fi
    
    # 6. Create backup manifest
    cat > "$backup_path/manifest.json" << EOF
{
  "backup_name": "$backup_name",
  "timestamp": "$timestamp",
  "type": "disaster_recovery",
  "components": {
    "database": {
      "file": "database.backup",
      "format": "pg_dump_custom",
      "compressed": true
    },
    "redis": {
      "file": "redis.rdb",
      "format": "rdb"
    },
    "config": {
      "file": "config.tar.gz",
      "format": "tar_gzip"
    },
    "logs": {
      "file": "logs.tar.gz",
      "format": "tar_gzip",
      "retention_days": 7
    },
    "ssl": {
      "file": "ssl.tar.gz",
      "format": "tar_gzip"
    }
  },
  "database_info": {
    "host": "$DB_HOST",
    "port": "$DB_PORT",
    "name": "$DB_NAME",
    "user": "$DB_USER"
  },
  "redis_info": {
    "url": "$REDIS_URL"
  },
  "created_by": "disaster-recovery.sh",
  "version": "1.0"
}
EOF
    
    # 7. Calculate checksums
    log "Calculating checksums..."
    cd "$backup_path"
    find . -type f -exec sha256sum {} \; > checksums.sha256
    cd - > /dev/null
    
    # 8. Create archive
    log "Creating backup archive..."
    tar -czf "$BACKUP_DIR/$backup_name.tar.gz" -C "$BACKUP_DIR" "$backup_name"
    
    # 9. Upload to S3 if configured
    if [ ! -z "$S3_BACKUP_BUCKET" ]; then
        log "Uploading backup to S3..."
        aws s3 cp "$BACKUP_DIR/$backup_name.tar.gz" "s3://$S3_BACKUP_BUCKET/disaster-recovery/"
        aws s3 cp "$backup_path/manifest.json" "s3://$S3_BACKUP_BUCKET/disaster-recovery/"
    fi
    
    # 10. Cleanup local backup directory (keep archive)
    rm -rf "$backup_path"
    
    log "Disaster recovery backup completed: $backup_name.tar.gz"
    log "Backup size: $(du -h $BACKUP_DIR/$backup_name.tar.gz | cut -f1)"
    
    echo "$backup_name.tar.gz"
}

# Restore from backup
restore_backup() {
    local backup_file="$1"
    local backup_path
    
    if [ -z "$backup_file" ]; then
        log "ERROR: Backup file not specified"
        exit 1
    fi
    
    # Check if backup file exists
    if [ ! -f "$BACKUP_DIR/$backup_file" ] && [ ! -f "$backup_file" ]; then
        log "ERROR: Backup file not found: $backup_file"
        exit 1
    fi
    
    # Use full path if relative path provided
    if [ -f "$BACKUP_DIR/$backup_file" ]; then
        backup_file="$BACKUP_DIR/$backup_file"
    fi
    
    log "Starting disaster recovery restore from: $backup_file"
    
    # Extract backup
    local temp_dir=$(mktemp -d)
    backup_path="$temp_dir/$(basename $backup_file .tar.gz)"
    
    log "Extracting backup archive..."
    tar -xzf "$backup_file" -C "$temp_dir"
    
    # Verify backup integrity
    log "Verifying backup integrity..."
    cd "$backup_path"
    if ! sha256sum -c checksums.sha256; then
        log "ERROR: Backup integrity check failed"
        exit 1
    fi
    cd - > /dev/null
    
    # Read manifest
    if [ ! -f "$backup_path/manifest.json" ]; then
        log "ERROR: Backup manifest not found"
        exit 1
    fi
    
    log "Backup manifest found, proceeding with restore..."
    
    # Confirm restore operation
    echo "⚠️  WARNING: This will overwrite existing data!"
    echo "Database: $DB_NAME on $DB_HOST:$DB_PORT"
    echo "Redis: $REDIS_URL"
    read -p "Are you sure you want to proceed? (yes/no): " confirm
    
    if [ "$confirm" != "yes" ]; then
        log "Restore operation cancelled by user"
        exit 1
    fi
    
    # 1. Stop services (if running in Docker)
    log "Stopping services..."
    if command -v docker-compose &> /dev/null; then
        docker-compose -f docker-compose.production.yml stop gateway admin-dashboard developer-portal || true
    fi
    
    # 2. Restore database
    log "Restoring PostgreSQL database..."
    PGPASSWORD=$POSTGRES_PASSWORD pg_restore \
        -h $DB_HOST \
        -p $DB_PORT \
        -U $DB_USER \
        -d postgres \
        --verbose \
        --clean \
        --if-exists \
        --create \
        "$backup_path/database.backup"
    
    # 3. Restore Redis
    log "Restoring Redis data..."
    redis-cli -u $REDIS_URL FLUSHALL
    redis-cli -u $REDIS_URL --pipe < "$backup_path/redis.rdb"
    
    # 4. Restore configuration (optional)
    if [ -f "$backup_path/config.tar.gz" ]; then
        log "Restoring configuration files..."
        read -p "Restore configuration files? This may overwrite current config (yes/no): " restore_config
        if [ "$restore_config" = "yes" ]; then
            tar -xzf "$backup_path/config.tar.gz" -C /
        fi
    fi
    
    # 5. Restore SSL certificates
    if [ -f "$backup_path/ssl.tar.gz" ]; then
        log "Restoring SSL certificates..."
        tar -xzf "$backup_path/ssl.tar.gz" -C /
    fi
    
    # 6. Start services
    log "Starting services..."
    if command -v docker-compose &> /dev/null; then
        docker-compose -f docker-compose.production.yml up -d
    fi
    
    # 7. Wait for services to be ready
    log "Waiting for services to be ready..."
    sleep 30
    
    # 8. Verify restore
    log "Verifying restore..."
    if ! PGPASSWORD=$POSTGRES_PASSWORD pg_isready -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME; then
        log "ERROR: Database not ready after restore"
        exit 1
    fi
    
    if ! redis-cli -u $REDIS_URL ping > /dev/null; then
        log "ERROR: Redis not ready after restore"
        exit 1
    fi
    
    # Cleanup
    rm -rf "$temp_dir"
    
    log "Disaster recovery restore completed successfully"
}

# Test backup and restore procedures
test_recovery() {
    log "Starting disaster recovery test..."
    
    # Create test backup
    local backup_file=$(create_backup)
    
    # Test restore in dry-run mode (we'll just verify the backup can be read)
    log "Testing backup integrity..."
    
    local temp_dir=$(mktemp -d)
    tar -xzf "$BACKUP_DIR/$backup_file" -C "$temp_dir"
    
    local backup_path="$temp_dir/$(basename $backup_file .tar.gz)"
    
    # Verify checksums
    cd "$backup_path"
    if sha256sum -c checksums.sha256; then
        log "✓ Backup integrity test passed"
    else
        log "✗ Backup integrity test failed"
        exit 1
    fi
    cd - > /dev/null
    
    # Test database backup
    if pg_restore --list "$backup_path/database.backup" > /dev/null 2>&1; then
        log "✓ Database backup test passed"
    else
        log "✗ Database backup test failed"
        exit 1
    fi
    
    # Test Redis backup
    if [ -f "$backup_path/redis.rdb" ]; then
        log "✓ Redis backup test passed"
    else
        log "✗ Redis backup test failed"
        exit 1
    fi
    
    # Cleanup
    rm -rf "$temp_dir"
    
    log "Disaster recovery test completed successfully"
    log "Test backup created: $backup_file"
}

# Main execution
main() {
    local command="$1"
    local backup_file="$2"
    
    # Ensure log directory exists
    mkdir -p "$(dirname "$RECOVERY_LOG")"
    
    log "Starting disaster recovery script: $command"
    
    parse_db_url
    check_prerequisites
    
    case "$command" in
        "backup")
            create_backup
            ;;
        "restore")
            restore_backup "$backup_file"
            ;;
        "test")
            test_recovery
            ;;
        *)
            echo "Usage: $0 [backup|restore|test] [backup-file]"
            echo ""
            echo "Commands:"
            echo "  backup          - Create a full disaster recovery backup"
            echo "  restore <file>  - Restore from a disaster recovery backup"
            echo "  test            - Test backup and restore procedures"
            echo ""
            echo "Examples:"
            echo "  $0 backup"
            echo "  $0 restore disaster_recovery_20240101_120000.tar.gz"
            echo "  $0 test"
            exit 1
            ;;
    esac
    
    log "Disaster recovery script completed: $command"
}

# Run main function
main "$@"
#!/bin/bash

# Production Database Backup Script
# Usage: ./backup-database.sh [full|incremental]

set -e

# Configuration
BACKUP_TYPE=${1:-full}
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups"
RETENTION_DAYS=30
DATABASE_URL=${DATABASE_URL:-"postgresql://gateway:password@localhost:5432/gateway_prod"}

# Parse database URL
DB_HOST=$(echo $DATABASE_URL | sed -n 's/.*@\([^:]*\):.*/\1/p')
DB_PORT=$(echo $DATABASE_URL | sed -n 's/.*:\([0-9]*\)\/.*/\1/p')
DB_NAME=$(echo $DATABASE_URL | sed -n 's/.*\/\([^?]*\).*/\1/p')
DB_USER=$(echo $DATABASE_URL | sed -n 's/.*\/\/\([^:]*\):.*/\1/p')

# Ensure backup directory exists
mkdir -p $BACKUP_DIR

echo "🗄️  Starting $BACKUP_TYPE database backup..."
echo "Database: $DB_NAME on $DB_HOST:$DB_PORT"
echo "Timestamp: $TIMESTAMP"

case $BACKUP_TYPE in
  "full")
    BACKUP_FILE="$BACKUP_DIR/gateway_full_$TIMESTAMP.sql"
    
    echo "Creating full database backup..."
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
      --file="$BACKUP_FILE.custom"
    
    # Also create a plain SQL backup for easier inspection
    PGPASSWORD=$POSTGRES_PASSWORD pg_dump \
      -h $DB_HOST \
      -p $DB_PORT \
      -U $DB_USER \
      -d $DB_NAME \
      --verbose \
      --clean \
      --if-exists \
      --create \
      --format=plain \
      --file="$BACKUP_FILE"
    
    # Compress the plain SQL backup
    gzip "$BACKUP_FILE"
    
    echo "✓ Full backup completed:"
    echo "  Custom format: $BACKUP_FILE.custom"
    echo "  SQL format: $BACKUP_FILE.gz"
    ;;
    
  "incremental")
    # For incremental backups, we'll backup only changed data
    # This is a simplified approach - in production, you might use WAL-E or similar
    BACKUP_FILE="$BACKUP_DIR/gateway_incremental_$TIMESTAMP.sql"
    
    echo "Creating incremental backup (data only)..."
    PGPASSWORD=$POSTGRES_PASSWORD pg_dump \
      -h $DB_HOST \
      -p $DB_PORT \
      -U $DB_USER \
      -d $DB_NAME \
      --verbose \
      --data-only \
      --format=custom \
      --compress=9 \
      --file="$BACKUP_FILE.custom"
    
    echo "✓ Incremental backup completed: $BACKUP_FILE.custom"
    ;;
    
  *)
    echo "❌ Invalid backup type. Use 'full' or 'incremental'"
    exit 1
    ;;
esac

# Create backup metadata
cat > "$BACKUP_DIR/backup_$TIMESTAMP.json" << EOF
{
  "timestamp": "$TIMESTAMP",
  "type": "$BACKUP_TYPE",
  "database": "$DB_NAME",
  "host": "$DB_HOST",
  "port": "$DB_PORT",
  "files": [
    "$(basename $BACKUP_FILE.custom)",
    "$(basename $BACKUP_FILE.gz 2>/dev/null || echo '')"
  ],
  "size_bytes": $(du -b $BACKUP_FILE.custom | cut -f1),
  "created_by": "backup-database.sh",
  "retention_days": $RETENTION_DAYS
}
EOF

# Verify backup integrity
echo "🔍 Verifying backup integrity..."
if pg_restore --list "$BACKUP_FILE.custom" > /dev/null 2>&1; then
  echo "✓ Backup integrity verified"
else
  echo "❌ Backup integrity check failed!"
  exit 1
fi

# Clean up old backups
echo "🧹 Cleaning up old backups (older than $RETENTION_DAYS days)..."
find $BACKUP_DIR -name "gateway_*" -type f -mtime +$RETENTION_DAYS -delete
find $BACKUP_DIR -name "backup_*.json" -type f -mtime +$RETENTION_DAYS -delete

# Upload to cloud storage (if configured)
if [ ! -z "$AWS_S3_BACKUP_BUCKET" ]; then
  echo "☁️  Uploading backup to S3..."
  aws s3 cp "$BACKUP_FILE.custom" "s3://$AWS_S3_BACKUP_BUCKET/database-backups/"
  aws s3 cp "$BACKUP_DIR/backup_$TIMESTAMP.json" "s3://$AWS_S3_BACKUP_BUCKET/database-backups/"
  echo "✓ Backup uploaded to S3"
fi

# Send notification (if configured)
if [ ! -z "$WEBHOOK_URL" ]; then
  curl -X POST "$WEBHOOK_URL" \
    -H "Content-Type: application/json" \
    -d "{
      \"text\": \"Database backup completed successfully\",
      \"backup_type\": \"$BACKUP_TYPE\",
      \"timestamp\": \"$TIMESTAMP\",
      \"database\": \"$DB_NAME\"
    }"
fi

echo "🎉 Backup process completed successfully!"
echo "Backup location: $BACKUP_DIR"
echo "Files created:"
ls -lh "$BACKUP_DIR"/*$TIMESTAMP*
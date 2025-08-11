#!/bin/bash

# Deployment Automation Script for API Gateway
# Usage: ./deploy.sh [environment] [version]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Configuration
ENVIRONMENT=${1:-production}
VERSION=${2:-latest}
DEPLOY_LOG="/var/log/deploy.log"

# Environment-specific configurations
case $ENVIRONMENT in
    "development")
        COMPOSE_FILE="docker-compose.yml"
        NAMESPACE="api-gateway-dev"
        REPLICAS=1
        ;;
    "staging")
        COMPOSE_FILE="docker-compose.staging.yml"
        NAMESPACE="api-gateway-staging"
        REPLICAS=2
        ;;
    "production")
        COMPOSE_FILE="docker-compose.production.yml"
        NAMESPACE="api-gateway"
        REPLICAS=3
        ;;
    *)
        echo "ERROR: Invalid environment. Use: development, staging, or production"
        exit 1
        ;;
esac

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] [$ENVIRONMENT] $1" | tee -a "$DEPLOY_LOG"
}

# Check prerequisites
check_prerequisites() {
    log "Checking deployment prerequisites..."
    
    # Check required tools
    local required_tools=("docker" "docker-compose" "kubectl" "git")
    for tool in "${required_tools[@]}"; do
        if ! command -v $tool &> /dev/null; then
            log "ERROR: $tool is not installed"
            exit 1
        fi
    done
    
    # Check Docker daemon
    if ! docker info > /dev/null 2>&1; then
        log "ERROR: Docker daemon is not running"
        exit 1
    fi
    
    # Check Kubernetes connection (for production)
    if [ "$ENVIRONMENT" = "production" ]; then
        if ! kubectl cluster-info > /dev/null 2>&1; then
            log "ERROR: Cannot connect to Kubernetes cluster"
            exit 1
        fi
    fi
    
    log "Prerequisites check passed"
}

# Build Docker images
build_images() {
    log "Building Docker images for version $VERSION..."
    
    cd "$PROJECT_ROOT"
    
    # Build main gateway image
    log "Building gateway image..."
    docker build -f Dockerfile.production -t "api-gateway:$VERSION" .
    
    # Build admin dashboard image
    log "Building admin dashboard image..."
    docker build -f Dockerfile.admin -t "admin-dashboard:$VERSION" ./admin-dashboard
    
    # Build developer portal image
    log "Building developer portal image..."
    docker build -f developer-portal/Dockerfile -t "developer-portal:$VERSION" ./developer-portal
    
    # Tag images for registry
    if [ ! -z "$DOCKER_REGISTRY" ]; then
        log "Tagging images for registry..."
        docker tag "api-gateway:$VERSION" "$DOCKER_REGISTRY/api-gateway:$VERSION"
        docker tag "admin-dashboard:$VERSION" "$DOCKER_REGISTRY/admin-dashboard:$VERSION"
        docker tag "developer-portal:$VERSION" "$DOCKER_REGISTRY/developer-portal:$VERSION"
    fi
    
    log "Docker images built successfully"
}

# Push images to registry
push_images() {
    if [ -z "$DOCKER_REGISTRY" ]; then
        log "No Docker registry configured, skipping push"
        return
    fi
    
    log "Pushing images to registry..."
    
    docker push "$DOCKER_REGISTRY/api-gateway:$VERSION"
    docker push "$DOCKER_REGISTRY/admin-dashboard:$VERSION"
    docker push "$DOCKER_REGISTRY/developer-portal:$VERSION"
    
    log "Images pushed to registry successfully"
}

# Run database migrations
run_migrations() {
    log "Running database migrations..."
    
    # Set environment variables
    export NODE_ENV=$ENVIRONMENT
    
    # Run migrations
    cd "$PROJECT_ROOT"
    node scripts/migrate-production.js up
    
    log "Database migrations completed"
}

# Deploy with Docker Compose
deploy_docker_compose() {
    log "Deploying with Docker Compose..."
    
    cd "$PROJECT_ROOT"
    
    # Stop existing services
    log "Stopping existing services..."
    docker-compose -f "$COMPOSE_FILE" down || true
    
    # Pull latest images
    if [ ! -z "$DOCKER_REGISTRY" ]; then
        log "Pulling latest images..."
        docker-compose -f "$COMPOSE_FILE" pull
    fi
    
    # Start services
    log "Starting services..."
    docker-compose -f "$COMPOSE_FILE" up -d
    
    # Wait for services to be ready
    log "Waiting for services to be ready..."
    sleep 30
    
    # Health check
    local max_attempts=30
    local attempt=1
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f http://localhost:3000/health > /dev/null 2>&1; then
            log "Gateway health check passed"
            break
        fi
        
        log "Health check attempt $attempt/$max_attempts failed, retrying..."
        sleep 10
        ((attempt++))
    done
    
    if [ $attempt -gt $max_attempts ]; then
        log "ERROR: Gateway health check failed after $max_attempts attempts"
        exit 1
    fi
    
    log "Docker Compose deployment completed successfully"
}

# Deploy to Kubernetes
deploy_kubernetes() {
    log "Deploying to Kubernetes..."
    
    cd "$PROJECT_ROOT"
    
    # Create namespace if it doesn't exist
    kubectl create namespace "$NAMESPACE" --dry-run=client -o yaml | kubectl apply -f -
    
    # Apply configurations
    log "Applying Kubernetes configurations..."
    kubectl apply -f k8s/namespace.yaml
    kubectl apply -f k8s/configmap.yaml
    kubectl apply -f k8s/secrets.yaml
    kubectl apply -f k8s/postgres.yaml
    kubectl apply -f k8s/redis.yaml
    
    # Wait for database to be ready
    log "Waiting for database to be ready..."
    kubectl wait --for=condition=ready pod -l app=postgres -n "$NAMESPACE" --timeout=300s
    
    # Run migrations
    run_migrations
    
    # Deploy applications
    log "Deploying applications..."
    kubectl apply -f k8s/gateway.yaml
    kubectl apply -f k8s/admin-dashboard.yaml
    kubectl apply -f k8s/developer-portal.yaml
    kubectl apply -f k8s/ingress.yaml
    
    # Wait for deployments to be ready
    log "Waiting for deployments to be ready..."
    kubectl wait --for=condition=available deployment/gateway -n "$NAMESPACE" --timeout=300s
    kubectl wait --for=condition=available deployment/admin-dashboard -n "$NAMESPACE" --timeout=300s
    kubectl wait --for=condition=available deployment/developer-portal -n "$NAMESPACE" --timeout=300s
    
    # Scale deployments
    log "Scaling deployments..."
    kubectl scale deployment gateway --replicas=$REPLICAS -n "$NAMESPACE"
    kubectl scale deployment admin-dashboard --replicas=$REPLICAS -n "$NAMESPACE"
    kubectl scale deployment developer-portal --replicas=$REPLICAS -n "$NAMESPACE"
    
    log "Kubernetes deployment completed successfully"
}

# Run post-deployment tests
run_post_deployment_tests() {
    log "Running post-deployment tests..."
    
    cd "$PROJECT_ROOT"
    
    # Basic health checks
    local endpoints=(
        "http://localhost:3000/health"
        "http://localhost:3001/health"
        "http://localhost:3002/api/health"
    )
    
    for endpoint in "${endpoints[@]}"; do
        if curl -f "$endpoint" > /dev/null 2>&1; then
            log "✓ Health check passed: $endpoint"
        else
            log "✗ Health check failed: $endpoint"
            exit 1
        fi
    done
    
    # Run integration tests
    if [ -f "package.json" ]; then
        log "Running integration tests..."
        npm test -- --testPathPattern=integration
    fi
    
    log "Post-deployment tests completed successfully"
}

# Create deployment backup
create_deployment_backup() {
    log "Creating pre-deployment backup..."
    
    if [ -f "$PROJECT_ROOT/scripts/backup-database.sh" ]; then
        bash "$PROJECT_ROOT/scripts/backup-database.sh" full
        log "Pre-deployment backup created"
    else
        log "WARNING: Backup script not found, skipping backup"
    fi
}

# Send deployment notification
send_notification() {
    local status="$1"
    local message="$2"
    
    if [ ! -z "$WEBHOOK_URL" ]; then
        curl -X POST "$WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{
                \"text\": \"Deployment $status\",
                \"environment\": \"$ENVIRONMENT\",
                \"version\": \"$VERSION\",
                \"message\": \"$message\",
                \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"
            }" || true
    fi
    
    if [ ! -z "$SLACK_WEBHOOK_URL" ]; then
        local color="good"
        if [ "$status" = "failed" ]; then
            color="danger"
        fi
        
        curl -X POST "$SLACK_WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{
                \"attachments\": [{
                    \"color\": \"$color\",
                    \"title\": \"API Gateway Deployment $status\",
                    \"fields\": [
                        {\"title\": \"Environment\", \"value\": \"$ENVIRONMENT\", \"short\": true},
                        {\"title\": \"Version\", \"value\": \"$VERSION\", \"short\": true},
                        {\"title\": \"Message\", \"value\": \"$message\", \"short\": false}
                    ],
                    \"ts\": $(date +%s)
                }]
            }" || true
    fi
}

# Rollback deployment
rollback_deployment() {
    log "Rolling back deployment..."
    
    if [ "$ENVIRONMENT" = "production" ]; then
        # Kubernetes rollback
        kubectl rollout undo deployment/gateway -n "$NAMESPACE"
        kubectl rollout undo deployment/admin-dashboard -n "$NAMESPACE"
        kubectl rollout undo deployment/developer-portal -n "$NAMESPACE"
        
        # Wait for rollback to complete
        kubectl rollout status deployment/gateway -n "$NAMESPACE"
        kubectl rollout status deployment/admin-dashboard -n "$NAMESPACE"
        kubectl rollout status deployment/developer-portal -n "$NAMESPACE"
    else
        # Docker Compose rollback (restore from backup)
        if [ -f "$PROJECT_ROOT/scripts/disaster-recovery.sh" ]; then
            bash "$PROJECT_ROOT/scripts/disaster-recovery.sh" restore
        fi
    fi
    
    log "Rollback completed"
}

# Main deployment function
main() {
    local start_time=$(date +%s)
    
    # Ensure log directory exists
    mkdir -p "$(dirname "$DEPLOY_LOG")"
    
    log "Starting deployment to $ENVIRONMENT environment (version: $VERSION)"
    
    # Trap errors for cleanup
    trap 'log "ERROR: Deployment failed"; send_notification "failed" "Deployment failed during execution"; exit 1' ERR
    
    # Pre-deployment steps
    check_prerequisites
    create_deployment_backup
    
    # Build and push images
    build_images
    push_images
    
    # Run migrations
    run_migrations
    
    # Deploy based on environment
    if [ "$ENVIRONMENT" = "production" ]; then
        deploy_kubernetes
    else
        deploy_docker_compose
    fi
    
    # Post-deployment steps
    run_post_deployment_tests
    
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))
    
    log "Deployment completed successfully in ${duration}s"
    send_notification "succeeded" "Deployment completed successfully in ${duration}s"
}

# Handle command line arguments
case "${1:-}" in
    "rollback")
        rollback_deployment
        ;;
    "test")
        run_post_deployment_tests
        ;;
    *)
        main
        ;;
esac
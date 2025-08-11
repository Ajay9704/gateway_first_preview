# Comprehensive Testing Suite

This directory contains a comprehensive testing suite for the Professional API Gateway Interface, covering all aspects of the system from unit tests to load testing.

## Test Structure

```
tests/
├── unit/                    # Unit tests for individual components
│   └── plugins/            # Plugin-specific unit tests
├── integration/            # Integration tests for API endpoints and database
├── e2e/                   # End-to-end workflow tests
├── performance/           # Performance and load testing
├── load/                  # Artillery load testing configurations
├── helper.js              # Test utilities and mocks
├── setup.js               # Global test setup
└── README.md              # This file
```

## Test Categories

### 1. Unit Tests (`tests/unit/`)

Unit tests focus on testing individual components in isolation:

- **Authentication Plugin Tests** (`auth.unit.test.js`)
  - API key validation and hashing
  - JWT token verification
  - Role-based access control
  - IP whitelisting
  - Security features

- **Rate Limiting Plugin Tests** (`rateLimit.unit.test.js`)
  - Fixed window rate limiting
  - Sliding window rate limiting
  - Token bucket algorithm
  - Dynamic rate limiting
  - Performance optimization

- **Analytics Plugin Tests** (`analytics.unit.test.js`)
  - Metrics collection and aggregation
  - Real-time analytics
  - Dashboard KPIs calculation
  - Performance metrics tracking
  - Data export functionality

**Running Unit Tests:**
```bash
npm run test:unit
```

### 2. Integration Tests (`tests/integration/`)

Integration tests verify that different components work together correctly:

- **API Endpoints Integration** (`api-endpoints.integration.test.js`)
  - Authentication endpoints
  - Rate limiting enforcement
  - Admin API operations
  - Analytics data retrieval
  - OpenAPI validation
  - Webhook management
  - Error handling

- **Database Integration** (`database.integration.test.js`)
  - API key management operations
  - Request logging and retrieval
  - Usage billing calculations
  - Multi-tenant data isolation
  - Performance under load
  - Connection pool management

**Running Integration Tests:**
```bash
npm run test:integration
```

### 3. End-to-End Tests (`tests/e2e/`)

E2E tests simulate complete user workflows:

- **Admin Workflows** - Complete API key lifecycle management
- **Developer Workflows** - API discovery, usage, and subscription management
- **Rate Limiting Workflows** - From normal operation to rate limiting
- **Webhook Integration** - Event configuration and delivery
- **Multi-Environment** - Development to production deployment
- **Error Recovery** - System resilience and recovery

**Running E2E Tests:**
```bash
npm run test:e2e
```

### 4. Performance Tests (`tests/performance/`)

Performance tests ensure the system can handle high loads:

- **Rate Limiting Performance** (`rate-limiting.perf.test.js`)
  - High-volume concurrent requests
  - Multiple API key performance
  - Burst handling
  - Memory usage optimization
  - Latency under load

- **Load Testing** (`load-testing.perf.test.js`)
  - High concurrency scenarios
  - Sustained load testing
  - Mixed workload patterns
  - Database performance
  - Memory stability

**Running Performance Tests:**
```bash
npm run test:performance
```

### 5. Load Tests (`tests/load/`)

Artillery-based load testing configurations:

- **General Load Testing** (`artillery-config.yml`)
  - Realistic traffic patterns
  - Multiple user scenarios
  - Performance thresholds
  - Comprehensive metrics

- **Rate Limiting Stress** (`rate-limiting-stress.yml`)
  - Extreme load scenarios
  - Rate limit boundary testing
  - Different limit tiers
  - Rapid-fire requests

**Running Load Tests:**
```bash
npm run test:load
npm run test:load:rate-limiting
```

## Test Configuration

### Environment Variables

Tests use the following environment variables:

```bash
NODE_ENV=test
DATABASE_URL=postgresql://test:test@localhost:5432/test_gateway
REDIS_URL=redis://localhost:6379/1
JWT_SECRET=test-jwt-secret-key
STRIPE_SECRET_KEY=sk_test_fake_key
WEBHOOK_SECRET=test-webhook-secret
```

### Test Database Setup

Before running integration and E2E tests, set up the test database:

```bash
# Run migrations
npm run migrate

# Seed test data (for E2E tests)
npm run db:seed
```

### Mock Services

The test suite includes comprehensive mocks for:

- **Database Operations** - PostgreSQL queries and responses
- **Redis Cache** - Rate limiting and caching operations
- **External APIs** - Stripe, webhook endpoints
- **Authentication** - JWT tokens and API keys
- **Rate Limiting** - Various algorithms and strategies

## Running Tests

### All Tests
```bash
npm run test:all
```

### Individual Test Suites
```bash
npm run test:unit          # Unit tests only
npm run test:integration   # Integration tests only
npm run test:e2e          # End-to-end tests only
npm run test:performance  # Performance tests only
```

### Watch Mode (for development)
```bash
npm run test:watch
```

### With Coverage
```bash
npm run test:unit          # Includes coverage by default
npm run test:integration   # Includes coverage by default
npm run test:e2e          # Includes coverage by default
```

## CI/CD Integration

The testing suite is integrated with GitHub Actions:

- **Pull Request Tests** - Unit, integration, E2E, and frontend tests
- **Nightly Performance Tests** - Automated performance regression testing
- **Security Scans** - Dependency vulnerability and SAST scanning
- **Load Tests** - Manual trigger for comprehensive load testing

### GitHub Actions Workflow

The `.github/workflows/test-pipeline.yml` file defines:

1. **Unit Tests** - Fast feedback on code changes
2. **Integration Tests** - Database and API integration
3. **E2E Tests** - Complete workflow validation
4. **Frontend Tests** - React dashboard and developer portal
5. **Security Tests** - Vulnerability scanning
6. **Performance Tests** - Nightly performance validation
7. **Load Tests** - On-demand scalability testing

## Test Data Management

### Fixtures and Mocks

- **API Keys** - Pre-generated test keys with different permissions
- **Users and Tenants** - Multi-tenant test scenarios
- **Request Logs** - Historical data for analytics testing
- **Rate Limit Events** - Various rate limiting scenarios

### Data Isolation

- Each test suite uses isolated data
- Database transactions for test isolation
- Cleanup procedures after test completion
- Separate test database from development

## Performance Benchmarks

### Expected Performance Metrics

- **Throughput** - Minimum 200 requests/second under normal load
- **Latency** - 95th percentile under 200ms, 99th percentile under 500ms
- **Rate Limiting** - Handle 1000+ concurrent rate limit checks
- **Memory Usage** - Stable memory consumption under sustained load
- **Database** - Efficient query performance with large datasets

### Load Testing Thresholds

- **Success Rate** - Minimum 95% successful requests
- **Error Rate** - Maximum 5% error rate under normal load
- **Response Time** - P95 < 500ms, P99 < 1000ms
- **Throughput** - Minimum 100 requests/second sustained

## Debugging Tests

### Common Issues

1. **Database Connection** - Ensure PostgreSQL is running and accessible
2. **Redis Connection** - Verify Redis server is available
3. **Port Conflicts** - Check for conflicting services on test ports
4. **Environment Variables** - Verify all required env vars are set

### Debug Mode

Run tests with debug output:

```bash
DEBUG=* npm run test:unit
NODE_ENV=test DEBUG=gateway:* npm run test:integration
```

### Test Isolation

If tests are interfering with each other:

```bash
# Run tests in sequence instead of parallel
npm run test:unit -- --pool=forks --poolOptions.forks.singleFork=true
```

## Contributing to Tests

### Adding New Tests

1. **Unit Tests** - Add to appropriate plugin directory
2. **Integration Tests** - Add to integration directory with proper setup
3. **E2E Tests** - Add complete workflow scenarios
4. **Performance Tests** - Include performance assertions

### Test Naming Conventions

- Use descriptive test names
- Group related tests with `describe` blocks
- Use `it` for individual test cases
- Include expected behavior in test names

### Mock Guidelines

- Mock external dependencies
- Use realistic test data
- Maintain mock consistency across tests
- Document mock behavior

## Monitoring and Reporting

### Coverage Reports

Coverage reports are generated for each test suite:

- **Unit Test Coverage** - `coverage/unit/`
- **Integration Test Coverage** - `coverage/integration/`
- **E2E Test Coverage** - `coverage/e2e/`

### Performance Reports

Performance test results include:

- Response time distributions
- Throughput measurements
- Memory usage patterns
- Error rate analysis

### CI/CD Reports

GitHub Actions provides:

- Test result summaries
- Coverage reports
- Performance trend analysis
- Security scan results

## Maintenance

### Regular Tasks

1. **Update Dependencies** - Keep testing libraries current
2. **Review Performance** - Monitor performance trends
3. **Update Test Data** - Refresh fixtures and mocks
4. **Security Updates** - Address vulnerability findings

### Performance Monitoring

- Monitor test execution times
- Track performance regression
- Update performance thresholds
- Optimize slow tests

This comprehensive testing suite ensures the reliability, performance, and security of the Professional API Gateway Interface across all components and use cases.
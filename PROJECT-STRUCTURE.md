# Zuplo API Gateway - Project Structure

## Overview
This is a modern API management platform inspired by Zuplo, built with Node.js, React, and TypeScript.

## Directory Structure

```
zuplo-api-gateway/
├── 📁 admin-dashboard/          # React admin interface
│   ├── 📁 src/
│   │   ├── 📁 components/
│   │   │   ├── 📁 Landing/      # Landing page components
│   │   │   ├── 📁 Dashboard/    # Dashboard components
│   │   │   └── 📁 Router/       # Navigation components
│   │   ├── 📁 pages/
│   │   │   ├── 📁 Landing/      # Landing page
│   │   │   └── 📁 Dashboard/    # Dashboard pages
│   │   └── 📁 services/         # API services
│   ├── 📄 package.json
│   └── 📄 vite.config.ts
├── 📁 developer-portal/         # Next.js developer portal
│   ├── 📁 src/
│   │   ├── 📁 app/              # Next.js app router
│   │   └── 📁 components/       # Portal components
│   └── 📄 package.json
├── 📁 src/                      # API Gateway backend
│   ├── 📁 plugins/              # Gateway plugins
│   │   ├── 📄 auth.js           # Authentication
│   │   ├── 📄 rateLimit.js      # Rate limiting
│   │   ├── 📄 analytics.js      # Analytics
│   │   └── 📄 monetization.js   # Billing
│   ├── 📁 routes/               # API routes
│   └── 📄 index.js              # Main server
├── 📁 sql/                      # Database migrations
│   └── 📁 migrations/
├── 📁 tests/                    # Test suites
│   ├── 📁 unit/
│   ├── 📁 integration/
│   └── 📁 e2e/
├── 📁 monitoring/               # Observability
│   ├── 📁 grafana/
│   └── 📄 prometheus.yml
├── 📁 k8s/                      # Kubernetes manifests
├── 📁 scripts/                  # Utility scripts
├── 📄 docker-compose.yml        # Development environment
├── 📄 start-zuplo.js           # Development server
└── 📄 README.md
```

## Key Components

### 🎨 Landing Page (`admin-dashboard/src/components/Landing/`)
- **Hero.tsx** - Main hero section with call-to-action
- **Navigation.tsx** - Top navigation bar
- **FeatureGrid.tsx** - Feature showcase grid
- **CodeShowcase.tsx** - Interactive code examples
- **Testimonials.tsx** - Customer testimonials
- **Footer.tsx** - Site footer

### 🎛️ Dashboard (`admin-dashboard/src/components/Dashboard/`)
- **QuickStart.tsx** - Onboarding flow
- **SystemStatus.tsx** - System health monitoring
- **FeatureOverview.tsx** - Feature management

### 🔧 API Gateway (`src/`)
- **plugins/auth.js** - API key, JWT, OAuth authentication
- **plugins/rateLimit.js** - Token bucket rate limiting
- **plugins/analytics.js** - Request/response analytics
- **plugins/monetization.js** - Usage-based billing

### 📊 Monitoring (`monitoring/`)
- **prometheus.yml** - Metrics collection config
- **grafana/dashboards/** - Pre-built dashboards

## Technology Stack

### Frontend
- **React 19** - UI library
- **Material-UI v6** - Component library
- **TypeScript** - Type safety
- **Vite** - Build tool

### Backend
- **Node.js** - Runtime
- **Fastify** - Web framework
- **PostgreSQL** - Primary database
- **Redis** - Caching and rate limiting

### DevOps
- **Docker** - Containerization
- **Kubernetes** - Orchestration
- **Prometheus** - Metrics
- **Grafana** - Dashboards

## Features

### ✨ Core Features
- 🔐 **Authentication** - API keys, JWT, OAuth
- ⚡ **Rate Limiting** - Per-user, per-tenant limits
- 📊 **Analytics** - Real-time metrics
- 💰 **Monetization** - Usage-based billing
- 🌐 **Developer Portal** - Auto-generated docs
- 🔧 **Programmable** - Custom TypeScript policies

### 🚀 Advanced Features
- 🏢 **Multi-tenant** - Isolated environments
- 🔄 **Webhooks** - Event notifications
- 📈 **Observability** - Comprehensive monitoring
- 🛡️ **Security** - GDPR compliance, audit logs
- 🌍 **Multi-cloud** - Deploy anywhere

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   cd admin-dashboard && npm install
   ```

2. **Start development**
   ```bash
   npm run start-zuplo
   ```

3. **Access services**
   - Landing: http://localhost:5173
   - Gateway: http://localhost:3000
   - Docs: http://localhost:3000/docs

## Development Workflow

1. **Landing Page** - Modern Zuplo-inspired interface
2. **Dashboard** - Click floating action button to switch views
3. **API Gateway** - RESTful API with OpenAPI docs
4. **Developer Portal** - Auto-generated documentation

## Deployment

### Docker Compose (Development)
```bash
docker-compose up -d
```

### Kubernetes (Production)
```bash
kubectl apply -f k8s/
```

## Contributing

1. Fork the repository
2. Create feature branch
3. Add tests
4. Submit pull request

## License

MIT License - see LICENSE file for details.
# Getting Started with Zuplo

Welcome to Zuplo - the API management platform that's easy to learn, customize, and deploy!

## Quick Start

### 1. Install Dependencies

```bash
# Install main dependencies
npm install

# Install admin dashboard dependencies
cd admin-dashboard
npm install
cd ..
```

### 2. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your configuration
```

### 3. Start Development

**Option A: Use the batch script (Windows)**
```bash
start-dev.bat
```

**Option B: Manual start**
```bash
# Terminal 1: Start API Gateway
npm run dev

# Terminal 2: Start Admin Dashboard
cd admin-dashboard
npm run dev
```

### 4. Access Your Platform

- **Landing Page**: http://localhost:5173
- **API Gateway**: http://localhost:3000
- **Developer Portal**: http://localhost:3000/docs

## Features

### 🚀 Programmable
Write custom policies in TypeScript. No XML, no JSON strings, just code.

### 📊 Developer Portal
Beautiful, auto-generated documentation that's always in sync with your API.

### ⚡ Rate Limiting
Flexible rate limiting with custom rules per user, tenant, or API key.

### 🔐 Authentication
Industry-leading API key management with multiple auth methods.

### 📈 Analytics
Real-time metrics and analytics for all your APIs.

### 💰 Monetization
Built-in billing and subscription management with Stripe integration.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Landing Page  │    │  Admin Portal   │    │  Developer API  │
│   (Port 5173)   │    │   (Port 5173)   │    │   (Port 3000)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │  API Gateway    │
                       │   (Port 3000)   │
                       └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │     Redis       │
                       │  (Rate Limit)   │
                       └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   PostgreSQL    │
                       │ (Users, Logs)   │
                       └─────────────────┘
```

## Next Steps

1. **Explore the Landing Page** - Check out the modern Zuplo-inspired interface
2. **Configure Your APIs** - Add your backend services to the gateway
3. **Set Up Authentication** - Configure API keys and user management
4. **Enable Rate Limiting** - Protect your APIs with intelligent rate limiting
5. **Customize Policies** - Write custom TypeScript policies for your needs

## Support

- 📖 **Documentation**: See the `/docs` folder
- 🐛 **Issues**: Report issues on GitHub
- 💬 **Community**: Join our Discord/Slack

## License

MIT License - see LICENSE file for details.
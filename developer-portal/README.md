# API Developer Portal

A comprehensive developer portal built with Next.js for API discovery, documentation, and testing.

## Features

- **API Discovery**: Searchable catalog of all available APIs with filtering and categorization
- **Interactive Documentation**: OpenAPI-powered documentation with Swagger UI integration
- **API Testing Console**: Browser-based testing environment with request/response examples
- **Code Generation**: Multi-language code examples and SDK downloads
- **Developer Onboarding**: Self-service account creation and API key management
- **Responsive Design**: Mobile-friendly interface built with Tailwind CSS

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn
- API Gateway running on port 3000 (or configure GATEWAY_API_URL)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd developer-portal
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment variables:
```bash
cp .env.example .env.local
```

4. Configure environment variables in `.env.local`:
```env
GATEWAY_API_URL=http://localhost:3000
NEXT_PUBLIC_GATEWAY_URL=http://localhost:3000
```

5. Start the development server:
```bash
npm run dev
```

6. Open [http://localhost:3001](http://localhost:3001) in your browser.

## Project Structure

```
developer-portal/
├── src/
│   ├── app/                    # Next.js 13+ app directory
│   │   ├── apis/              # API discovery pages
│   │   ├── auth/              # Authentication pages
│   │   ├── console/           # API testing console
│   │   ├── docs/              # Documentation pages
│   │   └── layout.tsx         # Root layout
│   ├── components/            # React components
│   │   ├── APIs/              # API discovery components
│   │   ├── Auth/              # Authentication components
│   │   ├── Console/           # API console components
│   │   ├── Docs/              # Documentation components
│   │   ├── Home/              # Homepage components
│   │   └── Layout/            # Layout components
│   └── styles/                # Global styles
├── public/                    # Static assets
├── package.json
└── README.md
```

## Key Components

### API Discovery (`/apis`)
- Searchable API catalog with filters
- Category-based organization
- Grid and list view modes
- API status indicators (active, beta, deprecated)

### Interactive Documentation (`/docs`)
- OpenAPI/Swagger UI integration
- Multi-tab interface (docs, console, code examples)
- Real-time API testing
- Code generation in multiple languages

### API Console (`/console`)
- Interactive API testing environment
- Request/response inspection
- Parameter configuration
- Authentication handling

### Developer Onboarding (`/auth/register`)
- Multi-step registration process
- Email verification
- Automatic API key generation
- Quick start guidance

## Configuration

### Environment Variables

- `GATEWAY_API_URL`: Backend API gateway URL
- `NEXT_PUBLIC_GATEWAY_URL`: Public-facing gateway URL for client-side requests
- `NEXT_PUBLIC_APP_NAME`: Application name displayed in UI
- `NEXT_PUBLIC_APP_URL`: Application base URL

### API Integration

The portal expects the API gateway to provide:

1. **OpenAPI Specifications**: Available at `/api/openapi/{apiId}`
2. **API Metadata**: List of available APIs with metadata
3. **Authentication**: API key validation and management

## Development

### Available Scripts

- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run start`: Start production server
- `npm run lint`: Run ESLint
- `npm run type-check`: Run TypeScript type checking

### Adding New APIs

1. Ensure the API has an OpenAPI specification
2. Register the API in the gateway's API catalog
3. The portal will automatically discover and display the API

### Customization

- **Styling**: Modify `tailwind.config.js` and global CSS
- **Branding**: Update logos and colors in the layout components
- **Features**: Add new pages and components as needed

## Deployment

### Production Build

```bash
npm run build
npm run start
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3001
CMD ["npm", "start"]
```

### Environment Setup

Ensure all environment variables are properly configured for production:

- Set `GATEWAY_API_URL` to your production API gateway
- Configure authentication providers if using external auth
- Set up email service for onboarding notifications

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.
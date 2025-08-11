import Link from 'next/link'
import { BookOpen, Code, Zap, ArrowRight, FileText, Terminal } from 'lucide-react'

export function DocsHome() {
  const quickStart = [
    {
      title: 'Authentication',
      description: 'Learn how to authenticate with our APIs using API keys and OAuth2.',
      href: '/docs/authentication',
      icon: FileText,
    },
    {
      title: 'Making Requests',
      description: 'Understand request formats, headers, and response structures.',
      href: '/docs/requests',
      icon: Code,
    },
    {
      title: 'Rate Limiting',
      description: 'Learn about rate limits and how to handle them in your applications.',
      href: '/docs/rate-limiting',
      icon: Zap,
    },
    {
      title: 'Error Handling',
      description: 'Comprehensive guide to error codes and troubleshooting.',
      href: '/docs/errors',
      icon: Terminal,
    },
  ]

  const apiDocs = [
    {
      name: 'User Management API',
      description: 'Authentication, user profiles, and permissions',
      version: 'v2.1',
      href: '/docs/user-management',
      endpoints: 25,
    },
    {
      name: 'Analytics API',
      description: 'Real-time analytics and reporting',
      version: 'v1.8',
      href: '/docs/analytics',
      endpoints: 18,
    },
    {
      name: 'Payment API',
      description: 'Payment processing and billing',
      version: 'v3.0',
      href: '/docs/payments',
      endpoints: 32,
    },
    {
      name: 'Data Storage API',
      description: 'Data storage and synchronization',
      version: 'v2.5',
      href: '/docs/data-storage',
      endpoints: 28,
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              API Documentation
            </h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Everything you need to integrate with our APIs. Interactive documentation, 
              code examples, and comprehensive guides.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Quick Start Guide */}
        <section className="mb-16">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Quick Start Guide</h2>
            <p className="text-gray-600">
              Get up and running with our APIs in just a few steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {quickStart.map((item, index) => {
              const Icon = item.icon
              return (
                <Link
                  key={index}
                  href={item.href}
                  className="card hover:shadow-lg transition-shadow duration-200 group"
                >
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Icon className="w-5 h-5 text-primary-600" />
                    </div>
                    <div className="text-sm font-medium text-primary-600 uppercase tracking-wider">
                      Step {index + 1}
                    </div>
                  </div>
                  
                  <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-primary-600 transition-colors">
                    {item.title}
                  </h3>
                  
                  <p className="text-gray-600 text-sm mb-4">
                    {item.description}
                  </p>
                  
                  <div className="flex items-center text-primary-600 font-medium text-sm group-hover:translate-x-1 transition-transform">
                    <span>Learn more</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </div>
                </Link>
              )
            })}
          </div>
        </section>

        {/* API Reference */}
        <section>
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">API Reference</h2>
            <p className="text-gray-600">
              Detailed documentation for each API with interactive examples.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            {apiDocs.map((api, index) => (
              <Link
                key={index}
                href={api.href}
                className="card hover:shadow-lg transition-shadow duration-200 group"
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                      {api.name}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">Version {api.version}</p>
                  </div>
                  <div className="text-sm text-gray-500">
                    {api.endpoints} endpoints
                  </div>
                </div>
                
                <p className="text-gray-600 mb-4">
                  {api.description}
                </p>
                
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <span className="text-sm text-gray-500">Interactive docs</span>
                  <div className="flex items-center text-primary-600 font-medium text-sm group-hover:translate-x-1 transition-transform">
                    <span>View docs</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="text-center">
            <Link
              href="/apis"
              className="btn-primary inline-flex items-center space-x-2"
            >
              <BookOpen className="w-5 h-5" />
              <span>Browse All APIs</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
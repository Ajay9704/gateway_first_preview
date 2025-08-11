import Link from 'next/link'
import { ArrowRight, Database, Users, CreditCard, BarChart } from 'lucide-react'

export function FeaturedAPIs() {
  const apis = [
    {
      name: 'User Management API',
      description: 'Complete user authentication, profiles, and permissions management.',
      icon: Users,
      endpoints: 25,
      category: 'Authentication',
      href: '/apis/user-management',
    },
    {
      name: 'Analytics API',
      description: 'Real-time analytics, metrics, and reporting for your applications.',
      icon: BarChart,
      endpoints: 18,
      category: 'Analytics',
      href: '/apis/analytics',
    },
    {
      name: 'Payment API',
      description: 'Secure payment processing, subscriptions, and billing management.',
      icon: CreditCard,
      endpoints: 32,
      category: 'Payments',
      href: '/apis/payments',
    },
    {
      name: 'Data API',
      description: 'Flexible data storage, querying, and synchronization services.',
      icon: Database,
      endpoints: 28,
      category: 'Data',
      href: '/apis/data',
    },
  ]

  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Featured APIs
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Explore our most popular APIs that power thousands of applications worldwide.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {apis.map((api, index) => {
            const Icon = api.icon
            return (
              <div key={index} className="card hover:shadow-lg transition-shadow duration-200">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                    <Icon className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <span className="text-xs font-medium text-primary-600 uppercase tracking-wider">
                      {api.category}
                    </span>
                  </div>
                </div>
                
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {api.name}
                </h3>
                
                <p className="text-gray-600 text-sm mb-4">
                  {api.description}
                </p>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">
                    {api.endpoints} endpoints
                  </span>
                  <Link
                    href={api.href}
                    className="text-primary-600 hover:text-primary-700 font-medium text-sm inline-flex items-center space-x-1"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>

        <div className="text-center">
          <Link
            href="/apis"
            className="btn-primary inline-flex items-center space-x-2"
          >
            <span>View All APIs</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </section>
  )
}
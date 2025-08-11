import Link from 'next/link'
import { ArrowRight, Code, Zap, Shield } from 'lucide-react'

export function Hero() {
  return (
    <section className="bg-gradient-to-br from-primary-50 to-white py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
            Build with our
            <span className="text-primary-600"> powerful APIs</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Discover, test, and integrate with our comprehensive API platform. 
            Get started in minutes with our interactive documentation and testing tools.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link
              href="/apis"
              className="btn-primary inline-flex items-center space-x-2 text-lg px-8 py-3"
            >
              <span>Explore APIs</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              href="/docs/getting-started"
              className="btn-secondary inline-flex items-center space-x-2 text-lg px-8 py-3"
            >
              <Code className="w-5 h-5" />
              <span>View Docs</span>
            </Link>
          </div>

          {/* Feature highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Zap className="w-6 h-6 text-primary-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Fast Integration</h3>
              <p className="text-gray-600">
                Get up and running quickly with our SDKs and comprehensive documentation.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Shield className="w-6 h-6 text-primary-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Enterprise Security</h3>
              <p className="text-gray-600">
                Built with security in mind, featuring authentication, rate limiting, and monitoring.
              </p>
            </div>
            
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <Code className="w-6 h-6 text-primary-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Developer Friendly</h3>
              <p className="text-gray-600">
                Interactive API console, code examples, and SDKs in multiple languages.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
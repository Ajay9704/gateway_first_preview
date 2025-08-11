import Link from 'next/link'
import { Key, Code, Rocket } from 'lucide-react'

export function GettingStarted() {
  const steps = [
    {
      icon: Key,
      title: 'Get API Keys',
      description: 'Sign up for free and get your API keys instantly.',
      action: 'Create Account',
      href: '/auth/register',
    },
    {
      icon: Code,
      title: 'Explore APIs',
      description: 'Browse our interactive documentation and test endpoints.',
      action: 'View Docs',
      href: '/docs',
    },
    {
      icon: Rocket,
      title: 'Start Building',
      description: 'Integrate with our SDKs and start building amazing apps.',
      action: 'Get SDKs',
      href: '/docs/sdks',
    },
  ]

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Get Started in Minutes
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Follow these simple steps to start using our APIs in your applications.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <div key={index} className="text-center">
                <div className="relative mb-6">
                  <div className="w-16 h-16 bg-primary-600 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Icon className="w-8 h-8 text-white" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                    <span className="text-primary-600 font-bold text-sm">{index + 1}</span>
                  </div>
                </div>
                
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  {step.title}
                </h3>
                
                <p className="text-gray-600 mb-6">
                  {step.description}
                </p>
                
                <Link
                  href={step.href}
                  className="btn-secondary inline-block"
                >
                  {step.action}
                </Link>
              </div>
            )
          })}
        </div>

        <div className="text-center">
          <div className="bg-primary-50 rounded-lg p-8">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">
              Ready to get started?
            </h3>
            <p className="text-gray-600 mb-6">
              Join thousands of developers building with our APIs.
            </p>
            <Link
              href="/auth/register"
              className="btn-primary text-lg px-8 py-3"
            >
              Start Building Today
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
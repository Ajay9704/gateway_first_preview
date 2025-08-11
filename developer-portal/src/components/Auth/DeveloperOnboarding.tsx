'use client'

import { useState } from 'react'
import { CheckCircle, Key, Code, Rocket, ArrowRight, Copy } from 'lucide-react'

interface OnboardingStep {
  id: string
  title: string
  description: string
  icon: any
  completed: boolean
}

export function DeveloperOnboarding() {
  const [currentStep, setCurrentStep] = useState(0)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    company: '',
    useCase: '',
    agreeToTerms: false,
  })
  const [apiKey, setApiKey] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const steps: OnboardingStep[] = [
    {
      id: 'account',
      title: 'Create Account',
      description: 'Set up your developer account',
      icon: Key,
      completed: currentStep > 0,
    },
    {
      id: 'verification',
      title: 'Verify Email',
      description: 'Confirm your email address',
      icon: CheckCircle,
      completed: currentStep > 1,
    },
    {
      id: 'apikey',
      title: 'Get API Key',
      description: 'Generate your first API key',
      icon: Code,
      completed: currentStep > 2,
    },
    {
      id: 'start',
      title: 'Start Building',
      description: 'Make your first API call',
      icon: Rocket,
      completed: currentStep > 3,
    },
  ]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.agreeToTerms) return

    setIsLoading(true)
    
    // Simulate account creation
    setTimeout(() => {
      setCurrentStep(1)
      setIsLoading(false)
      
      // Simulate email verification after 2 seconds
      setTimeout(() => {
        setCurrentStep(2)
        
        // Generate API key
        const generatedKey = 'ak_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
        setApiKey(generatedKey)
        setCurrentStep(3)
      }, 2000)
    }, 1500)
  }

  const copyApiKey = () => {
    navigator.clipboard.writeText(apiKey)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Welcome to API Portal
          </h1>
          <p className="text-xl text-gray-600">
            Get started with our APIs in just a few simple steps
          </p>
        </div>

        {/* Progress Steps */}
        <div className="mb-12">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon
              const isActive = index === currentStep
              const isCompleted = step.completed

              return (
                <div key={step.id} className="flex flex-col items-center flex-1">
                  <div className="flex items-center w-full">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-colors ${
                        isCompleted
                          ? 'bg-green-500 border-green-500 text-white'
                          : isActive
                          ? 'bg-primary-600 border-primary-600 text-white'
                          : 'bg-white border-gray-300 text-gray-400'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle className="w-6 h-6" />
                      ) : (
                        <Icon className="w-6 h-6" />
                      )}
                    </div>
                    {index < steps.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 mx-4 transition-colors ${
                          isCompleted ? 'bg-green-500' : 'bg-gray-300'
                        }`}
                      />
                    )}
                  </div>
                  <div className="mt-4 text-center">
                    <h3
                      className={`text-sm font-medium ${
                        isActive || isCompleted ? 'text-gray-900' : 'text-gray-500'
                      }`}
                    >
                      {step.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">{step.description}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          {currentStep === 0 && (
            <div>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">
                Create Your Developer Account
              </h2>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="input"
                      placeholder="Enter your full name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="input"
                      placeholder="Enter your email"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    className="input"
                    placeholder="Enter your company name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    What will you use our APIs for? *
                  </label>
                  <textarea
                    required
                    value={formData.useCase}
                    onChange={(e) => setFormData({ ...formData, useCase: e.target.value })}
                    rows={4}
                    className="input"
                    placeholder="Describe your use case..."
                  />
                </div>

                <div className="flex items-start">
                  <input
                    type="checkbox"
                    id="terms"
                    checked={formData.agreeToTerms}
                    onChange={(e) => setFormData({ ...formData, agreeToTerms: e.target.checked })}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 mt-1"
                  />
                  <label htmlFor="terms" className="ml-3 text-sm text-gray-700">
                    I agree to the{' '}
                    <a href="/terms" className="text-primary-600 hover:text-primary-700">
                      Terms of Service
                    </a>{' '}
                    and{' '}
                    <a href="/privacy" className="text-primary-600 hover:text-primary-700">
                      Privacy Policy
                    </a>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !formData.agreeToTerms}
                  className="btn-primary w-full inline-flex items-center justify-center space-x-2"
                >
                  {isLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {currentStep === 1 && (
            <div className="text-center">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-yellow-600"></div>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Check Your Email
              </h2>
              <p className="text-gray-600 mb-6">
                We've sent a verification link to <strong>{formData.email}</strong>.
                Please check your email and click the link to verify your account.
              </p>
              <p className="text-sm text-gray-500">
                Didn't receive the email? Check your spam folder or{' '}
                <button className="text-primary-600 hover:text-primary-700">
                  resend verification email
                </button>
              </p>
            </div>
          )}

          {currentStep === 2 && (
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Email Verified!
              </h2>
              <p className="text-gray-600 mb-6">
                Your email has been verified successfully. Generating your API key...
              </p>
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
            </div>
          )}

          {currentStep === 3 && (
            <div>
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Key className="w-8 h-8 text-primary-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Your API Key is Ready!
                </h2>
                <p className="text-gray-600">
                  Here's your API key. Keep it secure and don't share it publicly.
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-6 mb-8">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      API Key
                    </label>
                    <div className="font-mono text-sm bg-white border border-gray-300 rounded-md px-3 py-2">
                      {apiKey}
                    </div>
                  </div>
                  <button
                    onClick={copyApiKey}
                    className="ml-4 btn-secondary inline-flex items-center space-x-2"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8">
                <h3 className="text-sm font-medium text-blue-900 mb-2">
                  Quick Start Example
                </h3>
                <pre className="text-xs text-blue-800 bg-blue-100 rounded p-3 overflow-x-auto">
{`curl -X GET "http://localhost:3000/user-management/users" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${apiKey}"`}
                </pre>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => setCurrentStep(4)}
                  className="btn-primary flex-1 inline-flex items-center justify-center space-x-2"
                >
                  <span>Continue to Documentation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button className="btn-secondary flex-1">
                  Download SDK
                </button>
              </div>
            </div>
          )}

          {currentStep === 4 && (
            <div>
              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Rocket className="w-8 h-8 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  You're All Set!
                </h2>
                <p className="text-gray-600">
                  Welcome to the API Portal community. Here's what you can do next:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="text-center p-6 border border-gray-200 rounded-lg">
                  <Code className="w-8 h-8 text-primary-600 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-900 mb-2">Explore APIs</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Browse our comprehensive API catalog
                  </p>
                  <a href="/apis" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
                    View APIs →
                  </a>
                </div>

                <div className="text-center p-6 border border-gray-200 rounded-lg">
                  <CheckCircle className="w-8 h-8 text-primary-600 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-900 mb-2">Try Console</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Test APIs interactively in your browser
                  </p>
                  <a href="/console" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
                    Open Console →
                  </a>
                </div>

                <div className="text-center p-6 border border-gray-200 rounded-lg">
                  <Key className="w-8 h-8 text-primary-600 mx-auto mb-4" />
                  <h3 className="font-semibold text-gray-900 mb-2">Read Docs</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Learn with our detailed documentation
                  </p>
                  <a href="/docs" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
                    View Docs →
                  </a>
                </div>
              </div>

              <div className="text-center">
                <a
                  href="/dashboard"
                  className="btn-primary inline-flex items-center space-x-2"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
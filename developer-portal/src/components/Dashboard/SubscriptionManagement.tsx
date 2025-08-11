'use client'

import { useState, useEffect } from 'react'
import { 
  CreditCard, 
  Check, 
  Star, 
  Zap, 
  Shield, 
  Users,
  ArrowRight,
  Calendar,
  AlertCircle
} from 'lucide-react'

interface Plan {
  id: string
  name: string
  price: number
  interval: 'month' | 'year'
  features: string[]
  limits: {
    requests: number
    apiKeys: number
    rateLimit: number
  }
  popular?: boolean
  current?: boolean
}

interface Subscription {
  id: string
  planId: string
  status: 'active' | 'canceled' | 'past_due' | 'trialing'
  currentPeriodStart: string
  currentPeriodEnd: string
  cancelAtPeriodEnd: boolean
  usage: {
    requests: number
    limit: number
  }
}

export function SubscriptionManagement() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showUpgradeModal, setShowUpgradeModal] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  useEffect(() => {
    fetchPlansAndSubscription()
  }, [])

  const fetchPlansAndSubscription = async () => {
    try {
      // TODO: Implement actual API calls
      const [plansResponse, subscriptionResponse] = await Promise.all([
        fetch('/api/plans'),
        fetch('/api/developer/subscription', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        })
      ])

      if (plansResponse.ok) {
        const plansData = await plansResponse.json()
        setPlans(plansData.plans || [])
      }

      if (subscriptionResponse.ok) {
        const subscriptionData = await subscriptionResponse.json()
        setCurrentSubscription(subscriptionData.subscription)
      }
    } catch (error) {
      console.error('Failed to fetch plans and subscription:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpgrade = (plan: Plan) => {
    setSelectedPlan(plan)
    setShowUpgradeModal(true)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'trialing':
        return 'bg-blue-100 text-blue-800'
      case 'past_due':
        return 'bg-yellow-100 text-yellow-800'
      case 'canceled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading subscription details...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900">Subscription Management</h2>
        <p className="text-gray-600 mt-1">
          Manage your subscription plan and billing preferences
        </p>
      </div>

      {/* Current Subscription */}
      {currentSubscription && (
        <div className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Current Subscription</h3>
            <span
              className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusColor(
                currentSubscription.status
              )}`}
            >
              {currentSubscription.status.charAt(0).toUpperCase() + currentSubscription.status.slice(1)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-600 mb-1">Current Plan</p>
              <p className="text-lg font-semibold text-gray-900">
                {plans.find(p => p.id === currentSubscription.planId)?.name || 'Unknown Plan'}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600 mb-1">Billing Period</p>
              <p className="text-sm text-gray-900">
                {formatDate(currentSubscription.currentPeriodStart)} -{' '}
                {formatDate(currentSubscription.currentPeriodEnd)}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600 mb-1">Usage This Period</p>
              <div className="flex items-center space-x-2">
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div
                    className="h-2 bg-primary-500 rounded-full"
                    style={{
                      width: `${Math.min(
                        (currentSubscription.usage.requests / currentSubscription.usage.limit) * 100,
                        100
                      )}%`
                    }}
                  />
                </div>
                <span className="text-sm text-gray-900">
                  {currentSubscription.usage.requests.toLocaleString()} /{' '}
                  {currentSubscription.usage.limit.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {currentSubscription.cancelAtPeriodEnd && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-5 h-5 text-yellow-600" />
                <p className="text-sm text-yellow-800">
                  Your subscription will be canceled at the end of the current billing period on{' '}
                  {formatDate(currentSubscription.currentPeriodEnd)}.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Available Plans */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Available Plans</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative bg-white border-2 rounded-lg p-6 ${
                plan.popular
                  ? 'border-primary-500 shadow-lg'
                  : plan.current
                  ? 'border-green-500'
                  : 'border-gray-200'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-primary-500 text-white px-3 py-1 text-sm font-medium rounded-full flex items-center space-x-1">
                    <Star className="w-4 h-4" />
                    <span>Most Popular</span>
                  </span>
                </div>
              )}

              {plan.current && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-green-500 text-white px-3 py-1 text-sm font-medium rounded-full flex items-center space-x-1">
                    <Check className="w-4 h-4" />
                    <span>Current Plan</span>
                  </span>
                </div>
              )}

              <div className="text-center mb-6">
                <h4 className="text-xl font-bold text-gray-900 mb-2">{plan.name}</h4>
                <div className="flex items-baseline justify-center space-x-1">
                  <span className="text-3xl font-bold text-gray-900">${plan.price}</span>
                  <span className="text-gray-600">/{plan.interval}</span>
                </div>
              </div>

              <div className="space-y-4 mb-6">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">API Requests</span>
                  <span className="font-medium text-gray-900">
                    {plan.limits.requests.toLocaleString()}/month
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">API Keys</span>
                  <span className="font-medium text-gray-900">{plan.limits.apiKeys}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Rate Limit</span>
                  <span className="font-medium text-gray-900">
                    {plan.limits.rateLimit.toLocaleString()}/hour
                  </span>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                    <span className="text-sm text-gray-700">{feature}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={() => handleUpgrade(plan)}
                disabled={plan.current}
                className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                  plan.current
                    ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                    : plan.popular
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-white text-primary-600 border border-primary-600 hover:bg-primary-50'
                }`}
              >
                {plan.current ? 'Current Plan' : 'Upgrade to ' + plan.name}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Upgrade Modal */}
      {showUpgradeModal && selectedPlan && (
        <UpgradeModal
          plan={selectedPlan}
          onClose={() => setShowUpgradeModal(false)}
          onSuccess={() => {
            setShowUpgradeModal(false)
            fetchPlansAndSubscription()
          }}
        />
      )}
    </div>
  )
}

interface UpgradeModalProps {
  plan: Plan
  onClose: () => void
  onSuccess: () => void
}

function UpgradeModal({ plan, onClose, onSuccess }: UpgradeModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('card')

  const handleUpgrade = async () => {
    setIsLoading(true)
    try {
      // TODO: Implement actual upgrade API call
      const response = await fetch('/api/developer/subscription/upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          planId: plan.id,
          paymentMethod
        })
      })

      if (response.ok) {
        onSuccess()
      }
    } catch (error) {
      console.error('Failed to upgrade subscription:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Upgrade to {plan.name}
        </h3>

        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Plan</span>
            <span className="font-medium text-gray-900">{plan.name}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Price</span>
            <span className="font-medium text-gray-900">
              ${plan.price}/{plan.interval}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Billing</span>
            <span className="font-medium text-gray-900">
              {plan.interval === 'month' ? 'Monthly' : 'Yearly'}
            </span>
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Payment Method
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="input"
          >
            <option value="card">Credit/Debit Card</option>
            <option value="paypal">PayPal</option>
          </select>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-start space-x-2">
            <Shield className="w-5 h-5 text-blue-600 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-900">Secure Payment</p>
              <p className="text-sm text-blue-700">
                Your payment information is encrypted and secure. You can cancel anytime.
              </p>
            </div>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary flex-1"
          >
            Cancel
          </button>
          <button
            onClick={handleUpgrade}
            disabled={isLoading}
            className="btn-primary flex-1 inline-flex items-center justify-center space-x-2"
          >
            {isLoading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
            ) : (
              <>
                <span>Upgrade Now</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
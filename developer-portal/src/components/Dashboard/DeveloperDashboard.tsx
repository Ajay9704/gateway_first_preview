'use client'

import { useState, useEffect } from 'react'
import { 
  Key, 
  BarChart3, 
  CreditCard, 
  Settings, 
  Plus,
  TrendingUp,
  Clock,
  AlertCircle,
  CheckCircle
} from 'lucide-react'
import { APIKeyManagement } from './APIKeyManagement'
import { UsageAnalytics } from './UsageAnalytics'
import { SubscriptionManagement } from './SubscriptionManagement'
import { BillingInvoices } from './BillingInvoices'
import { ProfileSettings } from './ProfileSettings'

interface DashboardStats {
  totalRequests: number
  activeKeys: number
  currentPlan: string
  monthlyUsage: number
  usageLimit: number
}

export function DeveloperDashboard() {
  const [activeTab, setActiveTab] = useState('overview')
  const [stats, setStats] = useState<DashboardStats>({
    totalRequests: 0,
    activeKeys: 0,
    currentPlan: 'Free',
    monthlyUsage: 0,
    usageLimit: 1000
  })
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    fetchDashboardStats()
  }, [])

  const fetchDashboardStats = async () => {
    try {
      // TODO: Implement actual API call
      const response = await fetch('/api/developer/stats', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setStats(data)
      }
    } catch (error) {
      console.error('Failed to fetch dashboard stats:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'keys', label: 'API Keys', icon: Key },
    { id: 'analytics', label: 'Analytics', icon: TrendingUp },
    { id: 'subscription', label: 'Subscription', icon: CreditCard },
    { id: 'billing', label: 'Billing', icon: Clock },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  const usagePercentage = (stats.monthlyUsage / stats.usageLimit) * 100

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Developer Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Manage your API keys, monitor usage, and track your subscriptions
          </p>
        </div>

        {/* Quick Stats */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <BarChart3 className="w-6 h-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Requests</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {isLoading ? '...' : stats.totalRequests.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Key className="w-6 h-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Active API Keys</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {isLoading ? '...' : stats.activeKeys}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <CreditCard className="w-6 h-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Current Plan</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {isLoading ? '...' : stats.currentPlan}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className={`p-2 rounded-lg ${
                  usagePercentage > 80 ? 'bg-red-100' : 'bg-yellow-100'
                }`}>
                  {usagePercentage > 80 ? (
                    <AlertCircle className="w-6 h-6 text-red-600" />
                  ) : (
                    <CheckCircle className="w-6 h-6 text-yellow-600" />
                  )}
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Monthly Usage</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {isLoading ? '...' : `${Math.round(usagePercentage)}%`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Usage Progress Bar */}
        {activeTab === 'overview' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Monthly Usage</h3>
              <span className="text-sm text-gray-600">
                {stats.monthlyUsage.toLocaleString()} / {stats.usageLimit.toLocaleString()} requests
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className={`h-3 rounded-full transition-all duration-300 ${
                  usagePercentage > 90 ? 'bg-red-500' :
                  usagePercentage > 75 ? 'bg-yellow-500' : 'bg-green-500'
                }`}
                style={{ width: `${Math.min(usagePercentage, 100)}%` }}
              />
            </div>
            {usagePercentage > 80 && (
              <p className="text-sm text-orange-600 mt-2">
                You're approaching your monthly limit. Consider upgrading your plan.
              </p>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center space-x-2 ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {activeTab === 'overview' && (
            <div className="p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Quick Actions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <button
                  onClick={() => setActiveTab('keys')}
                  className="p-6 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition-colors text-center"
                >
                  <Plus className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <h3 className="font-medium text-gray-900">Create API Key</h3>
                  <p className="text-sm text-gray-600 mt-1">Generate a new API key for your project</p>
                </button>

                <button
                  onClick={() => setActiveTab('analytics')}
                  className="p-6 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition-colors text-center"
                >
                  <BarChart3 className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <h3 className="font-medium text-gray-900">View Analytics</h3>
                  <p className="text-sm text-gray-600 mt-1">Monitor your API usage and performance</p>
                </button>

                <button
                  onClick={() => setActiveTab('subscription')}
                  className="p-6 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition-colors text-center"
                >
                  <CreditCard className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <h3 className="font-medium text-gray-900">Upgrade Plan</h3>
                  <p className="text-sm text-gray-600 mt-1">Increase your usage limits and features</p>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'keys' && <APIKeyManagement />}
          {activeTab === 'analytics' && <UsageAnalytics />}
          {activeTab === 'subscription' && <SubscriptionManagement />}
          {activeTab === 'billing' && <BillingInvoices />}
          {activeTab === 'settings' && <ProfileSettings />}
        </div>
      </div>
    </div>
  )
}
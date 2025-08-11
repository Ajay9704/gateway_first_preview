'use client'

import { useState, useEffect } from 'react'
import { Search, Filter, Grid, List, ArrowRight } from 'lucide-react'
import { APICard } from './APICard'
import { APIList } from './APIList'
import { SearchFilters } from './SearchFilters'

interface API {
  id: string
  name: string
  description: string
  version: string
  category: string
  endpoints: number
  status: 'active' | 'deprecated' | 'beta'
  tags: string[]
  lastUpdated: string
}

export function APIDiscovery() {
  const [apis, setApis] = useState<API[]>([])
  const [filteredApis, setFilteredApis] = useState<API[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [isLoading, setIsLoading] = useState(true)

  // Mock API data - in real implementation, this would come from the gateway
  useEffect(() => {
    const mockApis: API[] = [
      {
        id: 'user-management',
        name: 'User Management API',
        description: 'Complete user authentication, profiles, and permissions management with OAuth2 support.',
        version: 'v2.1',
        category: 'Authentication',
        endpoints: 25,
        status: 'active',
        tags: ['auth', 'users', 'oauth2', 'permissions'],
        lastUpdated: '2024-01-15'
      },
      {
        id: 'analytics',
        name: 'Analytics API',
        description: 'Real-time analytics, metrics, and reporting for comprehensive application insights.',
        version: 'v1.8',
        category: 'Analytics',
        endpoints: 18,
        status: 'active',
        tags: ['analytics', 'metrics', 'reporting', 'real-time'],
        lastUpdated: '2024-01-12'
      },
      {
        id: 'payments',
        name: 'Payment Processing API',
        description: 'Secure payment processing, subscriptions, and billing management with multiple providers.',
        version: 'v3.0',
        category: 'Payments',
        endpoints: 32,
        status: 'active',
        tags: ['payments', 'billing', 'subscriptions', 'stripe'],
        lastUpdated: '2024-01-10'
      },
      {
        id: 'data-storage',
        name: 'Data Storage API',
        description: 'Flexible data storage, querying, and synchronization services with real-time updates.',
        version: 'v2.5',
        category: 'Data',
        endpoints: 28,
        status: 'active',
        tags: ['storage', 'database', 'sync', 'real-time'],
        lastUpdated: '2024-01-08'
      },
      {
        id: 'notifications',
        name: 'Notification API',
        description: 'Multi-channel notification system supporting email, SMS, push, and webhooks.',
        version: 'v1.4',
        category: 'Communication',
        endpoints: 15,
        status: 'active',
        tags: ['notifications', 'email', 'sms', 'push'],
        lastUpdated: '2024-01-05'
      },
      {
        id: 'file-management',
        name: 'File Management API',
        description: 'Secure file upload, storage, and management with CDN integration.',
        version: 'v2.0',
        category: 'Storage',
        endpoints: 22,
        status: 'beta',
        tags: ['files', 'upload', 'cdn', 'storage'],
        lastUpdated: '2024-01-03'
      }
    ]

    setTimeout(() => {
      setApis(mockApis)
      setFilteredApis(mockApis)
      setIsLoading(false)
    }, 500)
  }, [])

  // Filter APIs based on search and filters
  useEffect(() => {
    let filtered = apis

    if (searchQuery) {
      filtered = filtered.filter(api =>
        api.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        api.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        api.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    }

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(api => api.category === selectedCategory)
    }

    if (selectedStatus !== 'all') {
      filtered = filtered.filter(api => api.status === selectedStatus)
    }

    setFilteredApis(filtered)
  }, [apis, searchQuery, selectedCategory, selectedStatus])

  const categories = ['all', ...Array.from(new Set(apis.map(api => api.category)))]
  const statuses = ['all', 'active', 'beta', 'deprecated']

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">API Discovery</h1>
              <p className="mt-2 text-gray-600">
                Explore and discover all available APIs in our platform
              </p>
            </div>
            <div className="mt-4 md:mt-0 flex items-center space-x-4">
              <div className="flex items-center space-x-2 bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-white text-primary-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Grid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'list'
                      ? 'bg-white text-primary-600 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar Filters */}
          <div className="lg:w-64 flex-shrink-0">
            <SearchFilters
              categories={categories}
              statuses={statuses}
              selectedCategory={selectedCategory}
              selectedStatus={selectedStatus}
              onCategoryChange={setSelectedCategory}
              onStatusChange={setSelectedStatus}
            />
          </div>

          {/* Main Content */}
          <div className="flex-1">
            {/* Search Bar */}
            <div className="mb-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search APIs, descriptions, or tags..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
              </div>
            </div>

            {/* Results Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="text-sm text-gray-600">
                {isLoading ? (
                  'Loading APIs...'
                ) : (
                  `${filteredApis.length} API${filteredApis.length !== 1 ? 's' : ''} found`
                )}
              </div>
            </div>

            {/* API Grid/List */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="card animate-pulse">
                    <div className="h-4 bg-gray-200 rounded mb-4"></div>
                    <div className="h-3 bg-gray-200 rounded mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded mb-4"></div>
                    <div className="h-8 bg-gray-200 rounded"></div>
                  </div>
                ))}
              </div>
            ) : filteredApis.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-4">
                  <Search className="w-12 h-12 mx-auto" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No APIs found</h3>
                <p className="text-gray-600">
                  Try adjusting your search criteria or filters.
                </p>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredApis.map((api) => (
                  <APICard key={api.id} api={api} />
                ))}
              </div>
            ) : (
              <APIList apis={filteredApis} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
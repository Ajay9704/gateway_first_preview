'use client'

import { useState, useEffect } from 'react'
import { Play, Save, History, Settings, Key } from 'lucide-react'
import { TryItConsole } from '@/components/Docs/TryItConsole'

export function APIConsole() {
  const [selectedAPI, setSelectedAPI] = useState('')
  const [apiSpecs, setApiSpecs] = useState<any[]>([])
  const [savedRequests, setSavedRequests] = useState<any[]>([])
  const [requestHistory, setRequestHistory] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Mock API specs - in real implementation, fetch from gateway
  useEffect(() => {
    const mockSpecs = [
      {
        id: 'user-management',
        name: 'User Management API',
        version: 'v2.1',
        spec: {
          openapi: '3.0.0',
          info: {
            title: 'User Management API',
            version: '2.1.0',
            description: 'Complete user authentication and management',
          },
          servers: [{ url: 'http://localhost:3000' }],
          paths: {
            '/user-management/users': {
              get: {
                summary: 'List users',
                parameters: [
                  { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
                  { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
                ],
                responses: { '200': { description: 'Success' } },
                security: [{ ApiKeyAuth: [] }],
              },
              post: {
                summary: 'Create user',
                requestBody: {
                  required: true,
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        required: ['name', 'email'],
                        properties: {
                          name: { type: 'string' },
                          email: { type: 'string', format: 'email' },
                        },
                      },
                    },
                  },
                },
                responses: { '201': { description: 'User created' } },
                security: [{ ApiKeyAuth: [] }],
              },
            },
          },
          components: {
            securitySchemes: {
              ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
            },
          },
        },
      },
      {
        id: 'analytics',
        name: 'Analytics API',
        version: 'v1.8',
        spec: {
          openapi: '3.0.0',
          info: {
            title: 'Analytics API',
            version: '1.8.0',
            description: 'Real-time analytics and reporting',
          },
          servers: [{ url: 'http://localhost:3000' }],
          paths: {
            '/analytics/metrics': {
              get: {
                summary: 'Get metrics',
                parameters: [
                  { name: 'start_date', in: 'query', schema: { type: 'string', format: 'date' } },
                  { name: 'end_date', in: 'query', schema: { type: 'string', format: 'date' } },
                ],
                responses: { '200': { description: 'Success' } },
                security: [{ ApiKeyAuth: [] }],
              },
            },
          },
          components: {
            securitySchemes: {
              ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
            },
          },
        },
      },
    ]

    setTimeout(() => {
      setApiSpecs(mockSpecs)
      setIsLoading(false)
    }, 500)
  }, [])

  const currentSpec = apiSpecs.find(spec => spec.id === selectedAPI)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">API Console</h1>
              <p className="mt-2 text-gray-600">
                Interactive testing environment for all APIs
              </p>
            </div>
            <div className="mt-4 md:mt-0 flex items-center space-x-4">
              <button className="btn-secondary inline-flex items-center space-x-2">
                <History className="w-4 h-4" />
                <span>History</span>
              </button>
              <button className="btn-secondary inline-flex items-center space-x-2">
                <Save className="w-4 h-4" />
                <span>Saved</span>
              </button>
              <button className="btn-primary inline-flex items-center space-x-2">
                <Key className="w-4 h-4" />
                <span>API Keys</span>
              </button>
            </div>
          </div>

          {/* API Selection */}
          <div className="mt-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select API to test
            </label>
            <div className="max-w-md">
              <select
                value={selectedAPI}
                onChange={(e) => setSelectedAPI(e.target.value)}
                className="input"
              >
                <option value="">Choose an API...</option>
                {apiSpecs.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {spec.name} ({spec.version})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            <span className="ml-3 text-gray-600">Loading APIs...</span>
          </div>
        ) : !selectedAPI ? (
          <div className="text-center py-12">
            <div className="text-gray-400 mb-4">
              <Play className="w-16 h-16 mx-auto" />
            </div>
            <h3 className="text-xl font-medium text-gray-900 mb-2">
              Select an API to get started
            </h3>
            <p className="text-gray-600 mb-8">
              Choose an API from the dropdown above to start testing endpoints interactively.
            </p>
            
            {/* Quick Start Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="card text-left">
                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
                  <Key className="w-6 h-6 text-primary-600" />
                </div>
                <h4 className="text-lg font-semibold text-gray-900 mb-2">
                  Get API Keys
                </h4>
                <p className="text-gray-600 text-sm">
                  Generate API keys to authenticate your requests and start testing.
                </p>
              </div>
              
              <div className="card text-left">
                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
                  <Play className="w-6 h-6 text-primary-600" />
                </div>
                <h4 className="text-lg font-semibold text-gray-900 mb-2">
                  Test Endpoints
                </h4>
                <p className="text-gray-600 text-sm">
                  Make real API calls with our interactive console and see live responses.
                </p>
              </div>
              
              <div className="card text-left">
                <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center mb-4">
                  <Save className="w-6 h-6 text-primary-600" />
                </div>
                <h4 className="text-lg font-semibold text-gray-900 mb-2">
                  Save Requests
                </h4>
                <p className="text-gray-600 text-sm">
                  Save frequently used requests and build your personal API toolkit.
                </p>
              </div>
            </div>
          </div>
        ) : currentSpec ? (
          <TryItConsole apiSpec={currentSpec.spec} />
        ) : (
          <div className="text-center py-12">
            <h3 className="text-xl font-medium text-gray-900 mb-2">
              API not found
            </h3>
            <p className="text-gray-600">
              The selected API could not be loaded. Please try selecting a different API.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
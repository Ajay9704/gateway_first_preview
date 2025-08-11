'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { BookOpen, Code, Play, Download, ExternalLink } from 'lucide-react'
import { CodeGenerator } from './CodeGenerator'
import { TryItConsole } from './TryItConsole'

// Dynamically import SwaggerUI to avoid SSR issues
const SwaggerUI = dynamic(() => import('swagger-ui-react'), { ssr: false })

interface APIDocumentationProps {
  apiId: string
}

export function APIDocumentation({ apiId }: APIDocumentationProps) {
  const [openApiSpec, setOpenApiSpec] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<'docs' | 'console' | 'code'>('docs')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // In a real implementation, this would fetch the OpenAPI spec from the gateway
    const fetchOpenApiSpec = async () => {
      try {
        // Mock OpenAPI spec - in production, fetch from /api/openapi/{apiId}
        const mockSpec = {
          openapi: '3.0.0',
          info: {
            title: `${apiId.replace('-', ' ')} API`,
            version: '1.0.0',
            description: `Interactive documentation for the ${apiId} API`,
          },
          servers: [
            {
              url: process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:3000',
              description: 'API Gateway',
            },
          ],
          paths: {
            [`/${apiId}/users`]: {
              get: {
                summary: 'List users',
                description: 'Retrieve a list of users with optional filtering',
                parameters: [
                  {
                    name: 'limit',
                    in: 'query',
                    description: 'Maximum number of users to return',
                    schema: { type: 'integer', default: 10, maximum: 100 },
                  },
                  {
                    name: 'offset',
                    in: 'query',
                    description: 'Number of users to skip',
                    schema: { type: 'integer', default: 0 },
                  },
                ],
                responses: {
                  '200': {
                    description: 'Successful response',
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties: {
                            users: {
                              type: 'array',
                              items: {
                                type: 'object',
                                properties: {
                                  id: { type: 'string' },
                                  name: { type: 'string' },
                                  email: { type: 'string' },
                                  createdAt: { type: 'string', format: 'date-time' },
                                },
                              },
                            },
                            total: { type: 'integer' },
                            hasMore: { type: 'boolean' },
                          },
                        },
                      },
                    },
                  },
                },
                security: [{ ApiKeyAuth: [] }],
              },
              post: {
                summary: 'Create user',
                description: 'Create a new user account',
                requestBody: {
                  required: true,
                  content: {
                    'application/json': {
                      schema: {
                        type: 'object',
                        required: ['name', 'email'],
                        properties: {
                          name: { type: 'string', minLength: 1 },
                          email: { type: 'string', format: 'email' },
                          metadata: { type: 'object' },
                        },
                      },
                    },
                  },
                },
                responses: {
                  '201': {
                    description: 'User created successfully',
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            name: { type: 'string' },
                            email: { type: 'string' },
                            createdAt: { type: 'string', format: 'date-time' },
                          },
                        },
                      },
                    },
                  },
                },
                security: [{ ApiKeyAuth: [] }],
              },
            },
            [`/${apiId}/users/{userId}`]: {
              get: {
                summary: 'Get user',
                description: 'Retrieve a specific user by ID',
                parameters: [
                  {
                    name: 'userId',
                    in: 'path',
                    required: true,
                    description: 'User ID',
                    schema: { type: 'string' },
                  },
                ],
                responses: {
                  '200': {
                    description: 'User found',
                    content: {
                      'application/json': {
                        schema: {
                          type: 'object',
                          properties: {
                            id: { type: 'string' },
                            name: { type: 'string' },
                            email: { type: 'string' },
                            createdAt: { type: 'string', format: 'date-time' },
                            updatedAt: { type: 'string', format: 'date-time' },
                          },
                        },
                      },
                    },
                  },
                  '404': {
                    description: 'User not found',
                  },
                },
                security: [{ ApiKeyAuth: [] }],
              },
            },
          },
          components: {
            securitySchemes: {
              ApiKeyAuth: {
                type: 'apiKey',
                in: 'header',
                name: 'X-API-Key',
              },
            },
          },
        }

        setOpenApiSpec(mockSpec)
        setIsLoading(false)
      } catch (error) {
        console.error('Failed to fetch OpenAPI spec:', error)
        setIsLoading(false)
      }
    }

    fetchOpenApiSpec()
  }, [apiId])

  const tabs = [
    { id: 'docs', label: 'Documentation', icon: BookOpen },
    { id: 'console', label: 'Try It', icon: Play },
    { id: 'code', label: 'Code Examples', icon: Code },
  ]

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading API documentation...</p>
        </div>
      </div>
    )
  }

  if (!openApiSpec) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">API Not Found</h1>
          <p className="text-gray-600">The requested API documentation could not be found.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                {openApiSpec.info.title}
              </h1>
              <p className="mt-2 text-gray-600">
                {openApiSpec.info.description}
              </p>
              <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
                <span>Version {openApiSpec.info.version}</span>
                <span>•</span>
                <span>Base URL: {openApiSpec.servers[0]?.url}</span>
              </div>
            </div>
            <div className="mt-4 md:mt-0 flex items-center space-x-4">
              <button className="btn-secondary inline-flex items-center space-x-2">
                <Download className="w-4 h-4" />
                <span>Download Spec</span>
              </button>
              <button className="btn-primary inline-flex items-center space-x-2">
                <ExternalLink className="w-4 h-4" />
                <span>Open in Postman</span>
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-8">
            <nav className="flex space-x-8">
              {tabs.map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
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
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'docs' && (
          <div className="bg-white rounded-lg shadow-sm">
            <SwaggerUI spec={openApiSpec} />
          </div>
        )}

        {activeTab === 'console' && (
          <TryItConsole apiSpec={openApiSpec} />
        )}

        {activeTab === 'code' && (
          <CodeGenerator apiSpec={openApiSpec} />
        )}
      </div>
    </div>
  )
}
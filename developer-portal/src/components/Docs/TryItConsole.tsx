'use client'

import { useState } from 'react'
import { Play, Copy, Download, Settings } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { tomorrow } from 'react-syntax-highlighter/dist/esm/styles/prism'

interface TryItConsoleProps {
  apiSpec: any
}

export function TryItConsole({ apiSpec }: TryItConsoleProps) {
  const [selectedEndpoint, setSelectedEndpoint] = useState('')
  const [selectedMethod, setSelectedMethod] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [requestBody, setRequestBody] = useState('')
  const [queryParams, setQueryParams] = useState<Record<string, string>>({})
  const [pathParams, setPathParams] = useState<Record<string, string>>({})
  const [response, setResponse] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Extract endpoints from OpenAPI spec
  const endpoints = Object.entries(apiSpec.paths || {}).flatMap(([path, methods]: [string, any]) =>
    Object.entries(methods).map(([method, details]: [string, any]) => ({
      path,
      method: method.toUpperCase(),
      summary: details.summary || '',
      description: details.description || '',
      parameters: details.parameters || [],
      requestBody: details.requestBody,
      responses: details.responses || {},
    }))
  )

  const currentEndpoint = endpoints.find(
    (ep) => ep.path === selectedEndpoint && ep.method === selectedMethod
  )

  const handleExecuteRequest = async () => {
    if (!currentEndpoint || !apiKey) return

    setIsLoading(true)
    try {
      // Build URL with path parameters
      let url = `${apiSpec.servers[0]?.url}${currentEndpoint.path}`
      Object.entries(pathParams).forEach(([key, value]) => {
        url = url.replace(`{${key}}`, value)
      })

      // Add query parameters
      const queryString = new URLSearchParams(queryParams).toString()
      if (queryString) {
        url += `?${queryString}`
      }

      // Prepare request options
      const options: RequestInit = {
        method: currentEndpoint.method,
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
      }

      // Add request body for POST/PUT/PATCH
      if (['POST', 'PUT', 'PATCH'].includes(currentEndpoint.method) && requestBody) {
        options.body = requestBody
      }

      // Make the request
      const res = await fetch(url, options)
      const data = await res.json()

      setResponse({
        status: res.status,
        statusText: res.statusText,
        headers: Object.fromEntries(res.headers.entries()),
        data,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      setResponse({
        error: error instanceof Error ? error.message : 'Request failed',
        timestamp: new Date().toISOString(),
      })
    } finally {
      setIsLoading(false)
    }
  }

  const generateCurlCommand = () => {
    if (!currentEndpoint) return ''

    let url = `${apiSpec.servers[0]?.url}${currentEndpoint.path}`
    Object.entries(pathParams).forEach(([key, value]) => {
      url = url.replace(`{${key}}`, value)
    })

    const queryString = new URLSearchParams(queryParams).toString()
    if (queryString) {
      url += `?${queryString}`
    }

    let curl = `curl -X ${currentEndpoint.method} "${url}"`
    curl += ` \\\n  -H "Content-Type: application/json"`
    curl += ` \\\n  -H "X-API-Key: ${apiKey || 'YOUR_API_KEY'}"`

    if (['POST', 'PUT', 'PATCH'].includes(currentEndpoint.method) && requestBody) {
      curl += ` \\\n  -d '${requestBody}'`
    }

    return curl
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Request Panel */}
      <div className="space-y-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Request Configuration</h3>

          {/* API Key */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Enter your API key"
              className="input"
            />
          </div>

          {/* Endpoint Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Endpoint
            </label>
            <select
              value={`${selectedMethod}:${selectedEndpoint}`}
              onChange={(e) => {
                const [method, path] = e.target.value.split(':')
                setSelectedMethod(method)
                setSelectedEndpoint(path)
                setQueryParams({})
                setPathParams({})
                setRequestBody('')
              }}
              className="input"
            >
              <option value="">Select an endpoint</option>
              {endpoints.map((endpoint, index) => (
                <option key={index} value={`${endpoint.method}:${endpoint.path}`}>
                  {endpoint.method} {endpoint.path} - {endpoint.summary}
                </option>
              ))}
            </select>
          </div>

          {currentEndpoint && (
            <>
              {/* Path Parameters */}
              {currentEndpoint.parameters
                ?.filter((param: any) => param.in === 'path')
                .map((param: any) => (
                  <div key={param.name} className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {param.name} (path parameter)
                      {param.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    <input
                      type="text"
                      value={pathParams[param.name] || ''}
                      onChange={(e) =>
                        setPathParams({ ...pathParams, [param.name]: e.target.value })
                      }
                      placeholder={param.description}
                      className="input"
                    />
                  </div>
                ))}

              {/* Query Parameters */}
              {currentEndpoint.parameters
                ?.filter((param: any) => param.in === 'query')
                .map((param: any) => (
                  <div key={param.name} className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      {param.name} (query parameter)
                      {param.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    <input
                      type="text"
                      value={queryParams[param.name] || ''}
                      onChange={(e) =>
                        setQueryParams({ ...queryParams, [param.name]: e.target.value })
                      }
                      placeholder={param.description}
                      className="input"
                    />
                  </div>
                ))}

              {/* Request Body */}
              {['POST', 'PUT', 'PATCH'].includes(currentEndpoint.method) &&
                currentEndpoint.requestBody && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Request Body (JSON)
                    </label>
                    <textarea
                      value={requestBody}
                      onChange={(e) => setRequestBody(e.target.value)}
                      placeholder="Enter JSON request body"
                      rows={8}
                      className="input font-mono text-sm"
                    />
                  </div>
                )}

              {/* Execute Button */}
              <button
                onClick={handleExecuteRequest}
                disabled={isLoading || !apiKey}
                className="btn-primary w-full inline-flex items-center justify-center space-x-2"
              >
                {isLoading ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                ) : (
                  <Play className="w-4 h-4" />
                )}
                <span>{isLoading ? 'Executing...' : 'Execute Request'}</span>
              </button>
            </>
          )}
        </div>

        {/* cURL Command */}
        {currentEndpoint && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">cURL Command</h3>
              <button
                onClick={() => navigator.clipboard.writeText(generateCurlCommand())}
                className="btn-secondary inline-flex items-center space-x-1 text-sm"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>
            </div>
            <SyntaxHighlighter
              language="bash"
              style={tomorrow}
              className="rounded-lg"
              customStyle={{ margin: 0, fontSize: '12px' }}
            >
              {generateCurlCommand()}
            </SyntaxHighlighter>
          </div>
        )}
      </div>

      {/* Response Panel */}
      <div className="space-y-6">
        {response && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Response</h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => navigator.clipboard.writeText(JSON.stringify(response, null, 2))}
                  className="btn-secondary inline-flex items-center space-x-1 text-sm"
                >
                  <Copy className="w-4 h-4" />
                  <span>Copy</span>
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(response, null, 2)], {
                      type: 'application/json',
                    })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = 'api-response.json'
                    a.click()
                  }}
                  className="btn-secondary inline-flex items-center space-x-1 text-sm"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            {/* Response Status */}
            {response.status && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-4 text-sm">
                  <span className="font-medium">Status:</span>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      response.status >= 200 && response.status < 300
                        ? 'bg-green-100 text-green-800'
                        : response.status >= 400
                        ? 'bg-red-100 text-red-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {response.status} {response.statusText}
                  </span>
                  <span className="text-gray-500">
                    {new Date(response.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            )}

            {/* Response Body */}
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Response Body</h4>
              <SyntaxHighlighter
                language="json"
                style={tomorrow}
                className="rounded-lg"
                customStyle={{ margin: 0, fontSize: '12px' }}
              >
                {JSON.stringify(response.data || response.error || response, null, 2)}
              </SyntaxHighlighter>
            </div>

            {/* Response Headers */}
            {response.headers && (
              <div className="mt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Response Headers</h4>
                <SyntaxHighlighter
                  language="json"
                  style={tomorrow}
                  className="rounded-lg"
                  customStyle={{ margin: 0, fontSize: '12px' }}
                >
                  {JSON.stringify(response.headers, null, 2)}
                </SyntaxHighlighter>
              </div>
            )}
          </div>
        )}

        {/* Expected Responses */}
        {currentEndpoint && (
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Expected Responses</h3>
            <div className="space-y-4">
              {Object.entries(currentEndpoint.responses).map(([status, response]: [string, any]) => (
                <div key={status} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center space-x-2 mb-2">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        status.startsWith('2')
                          ? 'bg-green-100 text-green-800'
                          : status.startsWith('4') || status.startsWith('5')
                          ? 'bg-red-100 text-red-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      {status}
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {response.description}
                    </span>
                  </div>
                  {response.content?.['application/json']?.schema && (
                    <SyntaxHighlighter
                      language="json"
                      style={tomorrow}
                      className="rounded-lg"
                      customStyle={{ margin: 0, fontSize: '11px' }}
                    >
                      {JSON.stringify(response.content['application/json'].schema, null, 2)}
                    </SyntaxHighlighter>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
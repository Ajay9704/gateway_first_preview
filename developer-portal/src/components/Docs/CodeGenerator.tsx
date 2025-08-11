'use client'

import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { tomorrow } from 'react-syntax-highlighter/dist/esm/styles/prism'

interface CodeGeneratorProps {
  apiSpec: any
}

export function CodeGenerator({ apiSpec }: CodeGeneratorProps) {
  const [selectedLanguage, setSelectedLanguage] = useState('javascript')
  const [selectedEndpoint, setSelectedEndpoint] = useState('')
  const [selectedMethod, setSelectedMethod] = useState('')

  const languages = [
    { id: 'javascript', name: 'JavaScript', extension: 'js' },
    { id: 'python', name: 'Python', extension: 'py' },
    { id: 'curl', name: 'cURL', extension: 'sh' },
    { id: 'php', name: 'PHP', extension: 'php' },
    { id: 'java', name: 'Java', extension: 'java' },
    { id: 'csharp', name: 'C#', extension: 'cs' },
  ]

  // Extract endpoints from OpenAPI spec
  const endpoints = Object.entries(apiSpec.paths || {}).flatMap(([path, methods]: [string, any]) =>
    Object.entries(methods).map(([method, details]: [string, any]) => ({
      path,
      method: method.toUpperCase(),
      summary: details.summary || '',
      parameters: details.parameters || [],
      requestBody: details.requestBody,
    }))
  )

  const currentEndpoint = endpoints.find(
    (ep) => ep.path === selectedEndpoint && ep.method === selectedMethod
  )

  const generateCode = () => {
    if (!currentEndpoint) return ''

    const baseUrl = apiSpec.servers[0]?.url || 'https://api.example.com'
    const pathParams = currentEndpoint.parameters?.filter((p: any) => p.in === 'path') || []
    const queryParams = currentEndpoint.parameters?.filter((p: any) => p.in === 'query') || []
    const hasRequestBody = ['POST', 'PUT', 'PATCH'].includes(currentEndpoint.method) && currentEndpoint.requestBody

    switch (selectedLanguage) {
      case 'javascript':
        return generateJavaScript(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      case 'python':
        return generatePython(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      case 'curl':
        return generateCurl(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      case 'php':
        return generatePHP(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      case 'java':
        return generateJava(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      case 'csharp':
        return generateCSharp(baseUrl, currentEndpoint, pathParams, queryParams, hasRequestBody)
      default:
        return ''
    }
  }

  const generateJavaScript = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let code = `// ${endpoint.summary}\n`
    code += `const apiKey = 'YOUR_API_KEY';\n`
    code += `const baseUrl = '${baseUrl}';\n\n`

    // Path parameters
    if (pathParams.length > 0) {
      pathParams.forEach(param => {
        code += `const ${param.name} = '${param.example || 'example_value'}';\n`
      })
      code += '\n'
    }

    // Build URL
    let url = endpoint.path
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, `\${${param.name}}`)
    })
    code += `const url = \`\${baseUrl}${url}\`;\n\n`

    // Query parameters
    if (queryParams.length > 0) {
      code += `const params = new URLSearchParams({\n`
      queryParams.forEach((param, index) => {
        code += `  ${param.name}: '${param.example || 'example_value'}'${index < queryParams.length - 1 ? ',' : ''}\n`
      })
      code += `});\n\n`
    }

    // Request options
    code += `const options = {\n`
    code += `  method: '${endpoint.method}',\n`
    code += `  headers: {\n`
    code += `    'Content-Type': 'application/json',\n`
    code += `    'X-API-Key': apiKey\n`
    code += `  }`

    if (hasRequestBody) {
      code += `,\n  body: JSON.stringify({\n`
      code += `    // Add your request data here\n`
      code += `    name: 'example',\n`
      code += `    email: 'user@example.com'\n`
      code += `  })`
    }

    code += `\n};\n\n`

    // Make request
    const finalUrl = queryParams.length > 0 ? '`${url}?${params}`' : 'url'
    code += `fetch(${finalUrl}, options)\n`
    code += `  .then(response => response.json())\n`
    code += `  .then(data => console.log(data))\n`
    code += `  .catch(error => console.error('Error:', error));`

    return code
  }

  const generatePython = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let code = `# ${endpoint.summary}\n`
    code += `import requests\nimport json\n\n`
    code += `api_key = 'YOUR_API_KEY'\n`
    code += `base_url = '${baseUrl}'\n\n`

    // Path parameters
    if (pathParams.length > 0) {
      pathParams.forEach(param => {
        code += `${param.name} = '${param.example || 'example_value'}'\n`
      })
      code += '\n'
    }

    // Build URL
    let url = endpoint.path
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, `{${param.name}}`)
    })
    code += `url = f"{base_url}${url}"\n\n`

    // Headers
    code += `headers = {\n`
    code += `    'Content-Type': 'application/json',\n`
    code += `    'X-API-Key': api_key\n`
    code += `}\n\n`

    // Query parameters
    if (queryParams.length > 0) {
      code += `params = {\n`
      queryParams.forEach((param, index) => {
        code += `    '${param.name}': '${param.example || 'example_value'}'${index < queryParams.length - 1 ? ',' : ''}\n`
      })
      code += `}\n\n`
    }

    // Request body
    if (hasRequestBody) {
      code += `data = {\n`
      code += `    # Add your request data here\n`
      code += `    'name': 'example',\n`
      code += `    'email': 'user@example.com'\n`
      code += `}\n\n`
    }

    // Make request
    code += `try:\n`
    code += `    response = requests.${endpoint.method.toLowerCase()}(\n`
    code += `        url,\n`
    code += `        headers=headers`
    if (queryParams.length > 0) {
      code += `,\n        params=params`
    }
    if (hasRequestBody) {
      code += `,\n        json=data`
    }
    code += `\n    )\n`
    code += `    response.raise_for_status()\n`
    code += `    result = response.json()\n`
    code += `    print(json.dumps(result, indent=2))\n`
    code += `except requests.exceptions.RequestException as e:\n`
    code += `    print(f"Error: {e}")`

    return code
  }

  const generateCurl = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let url = `${baseUrl}${endpoint.path}`
    
    // Replace path parameters
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, param.example || 'example_value')
    })

    // Add query parameters
    if (queryParams.length > 0) {
      const params = queryParams.map(param => `${param.name}=${param.example || 'example_value'}`).join('&')
      url += `?${params}`
    }

    let code = `# ${endpoint.summary}\n`
    code += `curl -X ${endpoint.method} "${url}" \\\n`
    code += `  -H "Content-Type: application/json" \\\n`
    code += `  -H "X-API-Key: YOUR_API_KEY"`

    if (hasRequestBody) {
      code += ` \\\n  -d '{\n`
      code += `    "name": "example",\n`
      code += `    "email": "user@example.com"\n`
      code += `  }'`
    }

    return code
  }

  const generatePHP = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let code = `<?php\n// ${endpoint.summary}\n\n`
    code += `$apiKey = 'YOUR_API_KEY';\n`
    code += `$baseUrl = '${baseUrl}';\n\n`

    // Path parameters
    if (pathParams.length > 0) {
      pathParams.forEach(param => {
        code += `$${param.name} = '${param.example || 'example_value'}';\n`
      })
      code += '\n'
    }

    // Build URL
    let url = endpoint.path
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, `" . $${param.name} . "`)
    })
    code += `$url = $baseUrl . "${url}";\n\n`

    // Query parameters
    if (queryParams.length > 0) {
      code += `$params = [\n`
      queryParams.forEach((param, index) => {
        code += `    '${param.name}' => '${param.example || 'example_value'}'${index < queryParams.length - 1 ? ',' : ''}\n`
      })
      code += `];\n`
      code += `$url .= '?' . http_build_query($params);\n\n`
    }

    // Headers
    code += `$headers = [\n`
    code += `    'Content-Type: application/json',\n`
    code += `    'X-API-Key: ' . $apiKey\n`
    code += `];\n\n`

    // Request data
    if (hasRequestBody) {
      code += `$data = [\n`
      code += `    'name' => 'example',\n`
      code += `    'email' => 'user@example.com'\n`
      code += `];\n\n`
    }

    // cURL request
    code += `$ch = curl_init();\n`
    code += `curl_setopt($ch, CURLOPT_URL, $url);\n`
    code += `curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n`
    code += `curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);\n`
    code += `curl_setopt($ch, CURLOPT_CUSTOMREQUEST, '${endpoint.method}');\n`

    if (hasRequestBody) {
      code += `curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));\n`
    }

    code += `\n$response = curl_exec($ch);\n`
    code += `$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);\n`
    code += `curl_close($ch);\n\n`
    code += `if ($response === false) {\n`
    code += `    echo "cURL Error: " . curl_error($ch);\n`
    code += `} else {\n`
    code += `    echo "HTTP Code: " . $httpCode . "\\n";\n`
    code += `    echo "Response: " . $response;\n`
    code += `}\n?>`

    return code
  }

  const generateJava = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let code = `// ${endpoint.summary}\n`
    code += `import java.net.http.*;\nimport java.net.URI;\nimport java.io.IOException;\n\n`
    code += `public class APIClient {\n`
    code += `    private static final String API_KEY = "YOUR_API_KEY";\n`
    code += `    private static final String BASE_URL = "${baseUrl}";\n\n`
    code += `    public static void main(String[] args) throws IOException, InterruptedException {\n`

    // Build URL
    let url = endpoint.path
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, `" + ${param.name} + "`)
    })
    code += `        String url = BASE_URL + "${url}";\n\n`

    // Query parameters
    if (queryParams.length > 0) {
      code += `        url += "?`
      queryParams.forEach((param, index) => {
        code += `${param.name}=${param.example || 'example_value'}${index < queryParams.length - 1 ? '&' : ''}`
      })
      code += `";\n\n`
    }

    // Request builder
    code += `        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()\n`
    code += `            .uri(URI.create(url))\n`
    code += `            .header("Content-Type", "application/json")\n`
    code += `            .header("X-API-Key", API_KEY)\n`
    code += `            .${endpoint.method}(`

    if (hasRequestBody) {
      code += `HttpRequest.BodyPublishers.ofString("{\\"name\\":\\"example\\",\\"email\\":\\"user@example.com\\"}"))`
    } else {
      code += `HttpRequest.BodyPublishers.noBody())`
    }

    code += `;\n\n`
    code += `        HttpClient client = HttpClient.newHttpClient();\n`
    code += `        HttpResponse<String> response = client.send(\n`
    code += `            requestBuilder.build(),\n`
    code += `            HttpResponse.BodyHandlers.ofString()\n`
    code += `        );\n\n`
    code += `        System.out.println("Status: " + response.statusCode());\n`
    code += `        System.out.println("Response: " + response.body());\n`
    code += `    }\n}`

    return code
  }

  const generateCSharp = (baseUrl: string, endpoint: any, pathParams: any[], queryParams: any[], hasRequestBody: boolean) => {
    let code = `// ${endpoint.summary}\n`
    code += `using System;\nusing System.Net.Http;\nusing System.Text;\nusing System.Threading.Tasks;\n\n`
    code += `class Program\n{\n`
    code += `    private static readonly string ApiKey = "YOUR_API_KEY";\n`
    code += `    private static readonly string BaseUrl = "${baseUrl}";\n\n`
    code += `    static async Task Main(string[] args)\n    {\n`
    code += `        using var client = new HttpClient();\n`
    code += `        client.DefaultRequestHeaders.Add("X-API-Key", ApiKey);\n\n`

    // Build URL
    let url = endpoint.path
    pathParams.forEach(param => {
      url = url.replace(`{${param.name}}`, `{${param.name}}`)
    })
    code += `        var url = $"{BaseUrl}${url}";\n\n`

    // Query parameters
    if (queryParams.length > 0) {
      code += `        url += "?`
      queryParams.forEach((param, index) => {
        code += `${param.name}=${param.example || 'example_value'}${index < queryParams.length - 1 ? '&' : ''}`
      })
      code += `";\n\n`
    }

    // Request
    if (hasRequestBody) {
      code += `        var json = "{\\"name\\":\\"example\\",\\"email\\":\\"user@example.com\\"}";\n`
      code += `        var content = new StringContent(json, Encoding.UTF8, "application/json");\n`
      code += `        var response = await client.${endpoint.method.charAt(0).toUpperCase() + endpoint.method.slice(1).toLowerCase()}Async(url, content);\n`
    } else {
      code += `        var response = await client.${endpoint.method.charAt(0).toUpperCase() + endpoint.method.slice(1).toLowerCase()}Async(url);\n`
    }

    code += `\n        var responseContent = await response.Content.ReadAsStringAsync();\n`
    code += `        Console.WriteLine($"Status: {response.StatusCode}");\n`
    code += `        Console.WriteLine($"Response: {responseContent}");\n`
    code += `    }\n}`

    return code
  }

  const currentLanguage = languages.find(lang => lang.id === selectedLanguage)
  const generatedCode = generateCode()

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Language Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Programming Language
            </label>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="input"
            >
              {languages.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* Endpoint Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Endpoint
            </label>
            <select
              value={`${selectedMethod}:${selectedEndpoint}`}
              onChange={(e) => {
                const [method, path] = e.target.value.split(':')
                setSelectedMethod(method)
                setSelectedEndpoint(path)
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
        </div>
      </div>

      {/* Generated Code */}
      {generatedCode && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Generated {currentLanguage?.name} Code
            </h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => navigator.clipboard.writeText(generatedCode)}
                className="btn-secondary inline-flex items-center space-x-1 text-sm"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>
              <button
                onClick={() => {
                  const blob = new Blob([generatedCode], { type: 'text/plain' })
                  const url = URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `api-example.${currentLanguage?.extension}`
                  a.click()
                }}
                className="btn-secondary inline-flex items-center space-x-1 text-sm"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <SyntaxHighlighter
            language={selectedLanguage === 'csharp' ? 'csharp' : selectedLanguage}
            style={tomorrow}
            className="rounded-lg"
            customStyle={{ margin: 0, fontSize: '14px' }}
          >
            {generatedCode}
          </SyntaxHighlighter>
        </div>
      )}

      {/* SDK Information */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Official SDKs</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { name: 'JavaScript/Node.js', package: '@api-portal/js-sdk', install: 'npm install @api-portal/js-sdk' },
            { name: 'Python', package: 'api-portal-python', install: 'pip install api-portal-python' },
            { name: 'PHP', package: 'api-portal/php-sdk', install: 'composer require api-portal/php-sdk' },
            { name: 'Java', package: 'com.apiportal:java-sdk', install: 'Maven/Gradle dependency' },
            { name: 'C#', package: 'ApiPortal.SDK', install: 'dotnet add package ApiPortal.SDK' },
            { name: 'Go', package: 'github.com/api-portal/go-sdk', install: 'go get github.com/api-portal/go-sdk' },
          ].map((sdk, index) => (
            <div key={index} className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-2">{sdk.name}</h4>
              <p className="text-sm text-gray-600 mb-2">{sdk.package}</p>
              <code className="text-xs bg-gray-100 px-2 py-1 rounded">{sdk.install}</code>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
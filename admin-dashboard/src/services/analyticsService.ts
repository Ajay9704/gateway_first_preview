// Mock analytics service for testing
export interface MetricsData {
  timestamp: string
  requests: number
  errors: number
  response_time: number
}

export interface ResponseTimeData {
  timestamp: string
  avg_response_time: number
  p50_response_time: number
  p95_response_time: number
  p99_response_time: number
  endpoint: string
}

export interface DashboardMetrics {
  total_requests: number
  total_errors: number
  avg_response_time: number
  active_api_keys: number
  requests_per_second: number
  error_rate: number
  uptime: number
  top_endpoints: Array<{
    endpoint: string
    requests: number
    avg_response_time: number
  }>
  recent_activity: MetricsData[]
}

export interface TenantMetrics {
  tenant_id: string
  tenant_name: string
  total_requests: number
  total_errors: number
  avg_response_time: number
  unique_api_keys: number
  bandwidth_used: number
  error_rate: number
  top_endpoints: Array<{
    endpoint: string
    requests: number
    avg_response_time: number
  }>
}

export interface ExportOptions {
  includeMetrics?: string[]
  groupBy?: 'hour' | 'day' | 'week'
  tenantId?: string
}

// Mock data generator
const generateMockMetrics = (): DashboardMetrics => {
  return {
    total_requests: 125847,
    total_errors: 1247,
    avg_response_time: 145,
    active_api_keys: 42,
    requests_per_second: 87.5,
    error_rate: 0.0099,
    uptime: 99.97,
    top_endpoints: [
      { endpoint: '/api/v1/users', requests: 45231, avg_response_time: 120 },
      { endpoint: '/api/v1/orders', requests: 32145, avg_response_time: 180 },
      { endpoint: '/api/v1/products', requests: 28934, avg_response_time: 95 },
      { endpoint: '/api/v1/auth', requests: 19537, avg_response_time: 65 },
    ],
    recent_activity: Array.from({ length: 24 }, (_, i) => ({
      timestamp: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString(),
      requests: Math.floor(Math.random() * 1000) + 500,
      errors: Math.floor(Math.random() * 50),
      response_time: Math.floor(Math.random() * 100) + 100,
    }))
  }
}

export const analyticsService = {
  async getDashboardMetrics(period: string = '24h'): Promise<DashboardMetrics> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500))
    return generateMockMetrics()
  },

  async getMetrics(
    startDate: string,
    endDate: string,
    granularity: string = 'hour'
  ): Promise<MetricsData[]> {
    await new Promise(resolve => setTimeout(resolve, 300))
    return Array.from({ length: 24 }, (_, i) => ({
      timestamp: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString(),
      requests: Math.floor(Math.random() * 1000) + 500,
      errors: Math.floor(Math.random() * 50),
      response_time: Math.floor(Math.random() * 100) + 100,
    }))
  },

  async getResponseTimeMetrics(
    startDate: string,
    endDate: string,
    granularity: string = 'hour',
    endpoint?: string
  ): Promise<ResponseTimeData[]> {
    await new Promise(resolve => setTimeout(resolve, 300))
    return Array.from({ length: 24 }, (_, i) => ({
      timestamp: new Date(Date.now() - (23 - i) * 60 * 60 * 1000).toISOString(),
      avg_response_time: Math.floor(Math.random() * 100) + 100,
      p50_response_time: Math.floor(Math.random() * 80) + 80,
      p95_response_time: Math.floor(Math.random() * 200) + 200,
      p99_response_time: Math.floor(Math.random() * 500) + 500,
      endpoint: endpoint || '/api/v1/test'
    }))
  },

  async getTopEndpoints(period: string = '24h', limit: number = 10): Promise<any[]> {
    await new Promise(resolve => setTimeout(resolve, 200))
    return [
      { endpoint: '/api/v1/users', requests: 45231, avg_response_time: 120 },
      { endpoint: '/api/v1/orders', requests: 32145, avg_response_time: 180 },
      { endpoint: '/api/v1/products', requests: 28934, avg_response_time: 95 },
      { endpoint: '/api/v1/auth', requests: 19537, avg_response_time: 65 },
    ]
  },

  async getErrorAnalysis(period: string = '24h'): Promise<any> {
    await new Promise(resolve => setTimeout(resolve, 200))
    return {
      total_errors: 1247,
      error_rate: 0.0099,
      top_errors: [
        { code: 500, count: 456, message: 'Internal Server Error' },
        { code: 404, count: 321, message: 'Not Found' },
        { code: 401, count: 234, message: 'Unauthorized' },
        { code: 429, count: 236, message: 'Too Many Requests' },
      ]
    }
  },

  async getTenantMetrics(period: string = '24h', tenantId?: string): Promise<TenantMetrics> {
    await new Promise(resolve => setTimeout(resolve, 300))
    return {
      tenant_id: tenantId || '1',
      tenant_name: 'Default Tenant',
      total_requests: 45231,
      total_errors: 234,
      avg_response_time: 145,
      unique_api_keys: 12,
      bandwidth_used: 2.5,
      error_rate: 0.0052,
      top_endpoints: [
        { endpoint: '/api/v1/users', requests: 15231, avg_response_time: 120 },
        { endpoint: '/api/v1/orders', requests: 12145, avg_response_time: 180 },
      ]
    }
  },

  async getAllTenantsMetrics(period: string = '24h'): Promise<TenantMetrics[]> {
    await new Promise(resolve => setTimeout(resolve, 400))
    return [
      {
        tenant_id: '1',
        tenant_name: 'Default Tenant',
        total_requests: 45231,
        total_errors: 234,
        avg_response_time: 145,
        unique_api_keys: 12,
        bandwidth_used: 2.5,
        error_rate: 0.0052,
        top_endpoints: []
      }
    ]
  },

  async exportReport(
    startDate: string,
    endDate: string,
    format: 'csv' | 'pdf' = 'csv',
    options?: ExportOptions
  ): Promise<Blob> {
    await new Promise(resolve => setTimeout(resolve, 1000))
    return new Blob(['mock,csv,data'], { type: 'text/csv' })
  },

  async emailReport(reportConfig: any): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 500))
    return
  },

  async getRealtimeMetrics(): Promise<MetricsData> {
    return {
      timestamp: new Date().toISOString(),
      requests: Math.floor(Math.random() * 100) + 50,
      errors: Math.floor(Math.random() * 5),
      response_time: Math.floor(Math.random() * 50) + 100,
    }
  },
}
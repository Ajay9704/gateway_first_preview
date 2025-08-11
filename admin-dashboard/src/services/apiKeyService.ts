import { api } from './api'

export interface APIKey {
  id: number
  name: string
  key_hash: string
  permissions: string[]
  rate_limit: number
  ip_whitelist: string[]
  is_active: boolean
  expires_at?: string
  last_used_at?: string
  created_at: string
  usage_stats?: {
    total_requests: number
    requests_today: number
    last_24h_requests: number
  }
}

export interface CreateAPIKeyRequest {
  name: string
  permissions: string[]
  rate_limit?: number
  ip_whitelist?: string[]
  expires_at?: string
}

export interface UpdateAPIKeyRequest {
  name?: string
  permissions?: string[]
  rate_limit?: number
  ip_whitelist?: string[]
  is_active?: boolean
}

export const apiKeyService = {
  async getAPIKeys(): Promise<APIKey[]> {
    const response = await api.get('/keys')
    return response.data
  },

  async getAPIKey(id: number): Promise<APIKey> {
    const response = await api.get(`/keys/${id}`)
    return response.data
  },

  async createAPIKey(data: CreateAPIKeyRequest): Promise<APIKey & { key: string }> {
    const response = await api.post('/keys', data)
    return response.data
  },

  async updateAPIKey(id: number, data: UpdateAPIKeyRequest): Promise<APIKey> {
    const response = await api.put(`/keys/${id}`, data)
    return response.data
  },

  async deleteAPIKey(id: number): Promise<void> {
    await api.delete(`/keys/${id}`)
  },

  async revokeAPIKey(id: number): Promise<void> {
    await api.post(`/keys/${id}/revoke`)
  },

  async getAPIKeyUsage(id: number, period: string = '7d'): Promise<any> {
    const response = await api.get(`/keys/${id}/usage?period=${period}`)
    return response.data
  },

  async bulkDeleteAPIKeys(keyIds: number[]): Promise<void> {
    await api.post('/keys/bulk-delete', { keyIds })
  },

  async bulkRevokeAPIKeys(keyIds: number[]): Promise<void> {
    await api.post('/keys/bulk-revoke', { keyIds })
  },

  async getAPIKeyAnalytics(id: number, period: string = '7d'): Promise<{
    summary: {
      total_requests: number
      successful_requests: number
      failed_requests: number
      avg_response_time: number
      peak_requests_per_hour: number
      data_transferred: string
    }
    timeline: Array<{
      date: string
      requests: number
      errors: number
      avg_response_time: number
    }>
    top_endpoints: Array<{
      endpoint: string
      requests: number
      avg_response_time: number
    }>
    error_breakdown: Array<{
      status: number
      count: number
      percentage: number
    }>
  }> {
    const response = await api.get(`/keys/${id}/analytics?period=${period}`)
    return response.data
  },
}
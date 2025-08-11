import { api } from './api'

export interface Tenant {
  id: number
  name: string
  slug: string
  plan: string
  settings: Record<string, any>
  created_at: string
  updated_at: string
  stats?: {
    total_api_keys: number
    total_requests: number
    active_users: number
  }
}

export interface CreateTenantRequest {
  name: string
  slug: string
  plan?: string
  settings?: Record<string, any>
}

export interface UpdateTenantRequest {
  name?: string
  slug?: string
  plan?: string
  settings?: Record<string, any>
}

export const tenantService = {
  async getTenants(): Promise<Tenant[]> {
    const response = await api.get('/tenants')
    return response.data
  },

  async getTenant(id: number): Promise<Tenant> {
    const response = await api.get(`/tenants/${id}`)
    return response.data
  },

  async createTenant(data: CreateTenantRequest): Promise<Tenant> {
    const response = await api.post('/tenants', data)
    return response.data
  },

  async updateTenant(id: number, data: UpdateTenantRequest): Promise<Tenant> {
    const response = await api.put(`/tenants/${id}`, data)
    return response.data
  },

  async deleteTenant(id: number): Promise<void> {
    await api.delete(`/tenants/${id}`)
  },

  async getTenantStats(id: number): Promise<any> {
    const response = await api.get(`/tenants/${id}/stats`)
    return response.data
  },
}
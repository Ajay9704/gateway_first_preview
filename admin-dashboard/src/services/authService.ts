import { api } from './api'

interface LoginResponse {
  user: {
    id: number
    email: string
    name: string
    role: string
    tenant_id?: number
  }
  token: string
}

interface User {
  id: number
  email: string
  name: string
  role: string
  tenant_id?: number
}

export const authService = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await api.post('/auth/login', { email, password })
    return response.data
  },

  async getCurrentUser(): Promise<User> {
    const response = await api.get('/auth/me')
    return response.data
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },
}
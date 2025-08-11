import React, { createContext, useContext, useState, ReactNode } from 'react'

interface User {
  id: number
  email: string
  name: string
  role: string
  tenant_id?: number
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>({
    id: 1,
    email: 'admin@example.com',
    name: 'Admin User',
    role: 'admin'
  })
  const [loading, setLoading] = useState(false)

  const login = async (email: string, password: string) => {
    // Mock login for testing
    setUser({
      id: 1,
      email,
      name: 'Test User',
      role: 'admin'
    })
  }

  const logout = () => {
    setUser(null)
  }

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    loading,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}